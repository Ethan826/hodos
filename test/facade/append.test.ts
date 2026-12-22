import assert from "node:assert/strict"
import { test } from "node:test"
import * as fc from "fast-check"
import type {
  Constructors, Target, Anchor, DirectoryEndpoint, Endpoint, Path,
} from "../../src/facade/index.ts"
import {
  append, posix, url, anchorOf, endpointOf, segmentsOf, targetOf,
} from "../../src/facade/index.ts"
import { makePath } from "../../src/domain/path.ts"
import type { AppendFor } from "./fixtures.ts"
import { name, names, partsOf } from "./fixtures.ts"
import {
  associative, concatenation, fold, identity, stripRoundTrip, stripReassembly,
} from "./append-laws.ts"

const word = fc.array(fc.constantFrom("a", "b", "é", "e\u0301", "%2F", " "))

const curried = <T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>, child: Path<T, "rel", E>,
) => append(child)(base)

interface Composable<T extends Target> {
  readonly base: Path<T, Anchor, DirectoryEndpoint<T>>
  readonly middle: Path<T, "rel", DirectoryEndpoint<T>>
  readonly child: Path<T, "rel", Endpoint<T>>
}

/** Generates each shape of composable triple for every generated word. */
const checkTriples = async <T extends Target>(
  constructors: Constructors<T>,
  verify: (triple: Composable<T>) => void,
) => {
  const check = (
    first: ReadonlyArray<string>, second: ReadonlyArray<string>,
    last: ReadonlyArray<string>,
  ) => {
    const start = constructors.directory(names(constructors, first))
    const middle = constructors.directory(names(constructors, second))
    const directory = constructors.directory(names(constructors, last))
    const singleFile = constructors.file(name(constructors, "file"))
    const file = makePath({
      target: targetOf(singleFile),
      anchor: "rel",
      endpoint: endpointOf(singleFile),
      segments: segmentsOf(directory).concat(segmentsOf(singleFile)),
    })
    const absolute = makePath({
      target: targetOf(constructors.root),
      anchor: "abs",
      endpoint: endpointOf(constructors.root),
      segments: segmentsOf(start),
    })
    const children: ReadonlyArray<Path<T, "rel", Endpoint<T>>> = [
      directory, file, singleFile,
    ]
    for (const base of [start, absolute, constructors.root]) {
      for (const child of children) {
        verify({ base, middle, child })
      }
    }
  }
  check(["a"], ["b"], ["c"])
  check([], [], [])
  await fc.assert(fc.property(word, word, word, check))
}

const lawSuite = async <T extends Target>(
  label: string, constructors: Constructors<T>, join: AppendFor<T>,
) => {
  const checkAssociation = ({ base, middle, child }: Composable<T>) => {
    associative(join, base, middle, child)
  }
  const checkIdentity = ({ base, child }: Composable<T>) => {
    identity(join, constructors, base, child)
  }
  const checkConcatenation = ({ base, child }: Composable<T>) => {
    concatenation(join, base, child)
  }
  const checkFold = ({ base, child }: Composable<T>) => {
    fold(join, base, child)
  }
  const checkStrip = ({ base, child }: Composable<T>) => {
    stripRoundTrip(join, constructors, base, child)
  }
  const checkStyles = ({ base, child }: Composable<T>) => {
    assert.deepEqual(
      partsOf(append(child)(base)), partsOf(append(base, child)),
    )
  }
  const laws = [
    { title: "associativity", verify: checkAssociation },
    { title: "identity", verify: checkIdentity },
    { title: "concatenation and outer parts", verify: checkConcatenation },
    { title: "fold", verify: checkFold },
    { title: "strip round trip", verify: checkStrip },
    { title: "curried and direct equivalence", verify: checkStyles },
  ]
  for (const law of laws) {
    const run = async () => {
      await checkTriples(constructors, law.verify)
    }
    await test(label + " " + law.title, run)
  }

  await test(label + " strip reassembles independent paths", async () => {
    let matched = 0
    let unmatched = 0
    const check = (prefix: Array<string>, suffix: Array<string>) => {
      const base = constructors.directory(names(constructors, ["a", ...prefix]))
      const matching = constructors.directory(names(
        constructors, ["a", ...prefix, ...suffix],
      ))
      const different = constructors.directory(names(
        constructors, ["b", ...prefix, ...suffix],
      ))
      stripReassembly(join, constructors, base, matching, true)
      matched += 1
      stripReassembly(join, constructors, base, different, false)
      unmatched += 1
      const singleFile = constructors.file(name(constructors, "f"))
      const file = makePath({
        target: targetOf(singleFile), anchor: "rel",
        endpoint: endpointOf(singleFile),
        segments: segmentsOf(matching).concat(segmentsOf(singleFile)),
      })
      stripReassembly(join, constructors, base, file, true)
      const absolute = makePath({
        target: targetOf(matching), anchor: "abs",
        endpoint: endpointOf(matching), segments: segmentsOf(matching),
      })
      const absoluteBase = makePath({
        target: targetOf(base), anchor: "abs",
        endpoint: endpointOf(base), segments: segmentsOf(base),
      })
      stripReassembly(join, constructors, absoluteBase, absolute, true)
      stripReassembly(join, constructors, base, absolute, false)
      stripReassembly(join, constructors, absoluteBase, matching, false)
      stripReassembly(join, constructors, base, constructors.empty, false)
      const sameNamesAsFile = constructors.directory(segmentsOf(file))
      stripReassembly(join, constructors, sameNamesAsFile, file, false)
    }
    await fc.assert(fc.property(word, word, check))
    assert.ok(matched > 0)
    assert.ok(unmatched > 0)
  })
}

await lawSuite<"posix">("POSIX direct", posix, append)
await lawSuite<"posix">("POSIX curried", posix, curried)
await lawSuite<"url">("URL direct", url, append)
await lawSuite<"url">("URL curried", url, curried)

/** Wrong composition that reverses the two words. */
const swapped = <T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => makePath({
  target: targetOf(base),
  anchor: anchorOf(base),
  endpoint: endpointOf(child),
  segments: segmentsOf(child).concat(segmentsOf(base)),
})

/** Wrong composition that keeps the first nonempty word. */
const firstNonempty = <
  T extends Target, A extends Anchor, E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => makePath({
  target: targetOf(base),
  anchor: anchorOf(base),
  endpoint: endpointOf(child),
  segments: segmentsOf(base).length === 0
    ? segmentsOf(child)
    : segmentsOf(base),
})

const controlSuite = async <T extends Target>(
  label: string, constructors: Constructors<T>, join: AppendFor<T>,
) => {
  await test(label + " is a lawful relative-directory monoid", async () => {
    const check = (first: Array<string>, second: Array<string>,
      third: Array<string>) => {
      const base = constructors.directory(names(constructors, first))
      const middle = constructors.directory(names(constructors, second))
      const child = constructors.directory(names(constructors, third))
      associative(join, base, middle, child)
      identity(join, constructors, base, child)
    }
    await fc.assert(fc.property(word, word, word, check))
  })

  await test(label + " violates concatenation, fold and strip", () => {
    const base = constructors.directory(names(constructors, ["a"]))
    const child = constructors.directory(names(constructors, ["b"]))
    const checkConcatenation = () => { concatenation(join, base, child) }
    const checkFold = () => { fold(join, base, child) }
    assert.throws(checkConcatenation, assert.AssertionError)
    assert.throws(checkFold, assert.AssertionError)
    const checkRoundTrip = () => {
      stripRoundTrip(join, constructors, base, child)
    }
    assert.throws(checkRoundTrip, assert.AssertionError)
    const path = constructors.directory(names(constructors, ["a", "b"]))
    const checkReassembly = () => {
      stripReassembly(join, constructors, base, path, true)
    }
    assert.throws(checkReassembly, assert.AssertionError)
  })
}

await controlSuite<"posix">("POSIX swapped", posix, swapped)
await controlSuite<"posix">("POSIX first nonempty", posix, firstNonempty)
await controlSuite<"url">("URL swapped", url, swapped)
await controlSuite<"url">("URL first nonempty", url, firstNonempty)
