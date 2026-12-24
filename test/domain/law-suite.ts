import { startRoot } from "../../src/domain/start.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import {
  endpointOf,
  makePath,
  segmentsOf,
  startOf,
  targetOf,
} from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../../src/domain/target.ts";
import type { AppendFor } from "./fixtures.ts";
import { name, names, windowsRoots } from "./fixtures.ts";
import {
  associative,
  concatenation,
  fold,
  identity,
  stripRoundTrip,
  stripReassembly,
} from "./append-laws.ts";

/** The names that the laws join. */
export const word = fc.array(
  fc.constantFrom("a", "b", "é", "e\u0301", "%2F", " "),
);

/** The same, without the lone space that Windows refuses. */
export const windowsWord = fc.array(
  fc.constantFrom("a", "b", "é", "e\u0301", "%2F", " a"),
);

/** The label of a Windows root, with its letter or its two names. */
export const labelOf = (root: (typeof windowsRoots)[number]) =>
  "Windows " + JSON.stringify(startRoot(startOf(root)));

/** A base, a middle and a child that can be joined in that order. */
export interface Composable<T extends Target> {
  readonly base: Path<T, Anchor, DirectoryEndpoint<T>>;
  readonly middle: Path<T, "rel", DirectoryEndpoint<T>>;
  readonly child: Path<T, "rel", Endpoint<T>>;
}

/** Generates each shape of composable triple for every generated word. */
export const checkTriples = async <T extends Target>(
  constructors: Constructors<T>,
  root: Path<T, "abs", DirectoryEndpoint<T>>,
  verify: (triple: Composable<T>) => void,
) => {
  const check = (
    first: ReadonlyArray<string>,
    second: ReadonlyArray<string>,
    last: ReadonlyArray<string>,
  ) => {
    const start = constructors.directory(names(constructors, first));
    const middle = constructors.directory(names(constructors, second));
    const directory = constructors.directory(names(constructors, last));
    const singleFile = constructors.file(name(constructors, "file"));
    const file = makePath({
      start: startOf(singleFile),
      endpoint: endpointOf(singleFile),
      segments: segmentsOf(directory).concat(segmentsOf(singleFile)),
    });
    const absolute = makePath({
      start: startOf(root),
      endpoint: endpointOf(root),
      segments: segmentsOf(start),
    });
    const children: ReadonlyArray<Path<T, "rel", Endpoint<T>>> = [
      directory,
      file,
      singleFile,
    ];
    for (const base of [start, absolute, root]) {
      for (const child of children) {
        verify({ base, middle, child });
      }
    }
  };
  check(["a"], ["b"], ["c"]);
  check([], [], []);
  const words = wordsFor(targetOf(root));
  await fc.assert(fc.property(words, words, words, check));
};

/** Runs every law of composition on one way to join two paths. */
export const lawSuite = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  join: AppendFor<T>,
  root: Path<T, "abs", DirectoryEndpoint<T>>,
) => {
  const checkAssociation = ({ base, middle, child }: Composable<T>) => {
    associative(join, base, middle, child);
  };
  const checkIdentity = ({ base, child }: Composable<T>) => {
    identity(join, constructors, base, child);
  };
  const checkConcatenation = ({ base, child }: Composable<T>) => {
    concatenation(join, base, child);
  };
  const checkFold = ({ base, child }: Composable<T>) => {
    fold(join, base, child);
  };
  const checkStrip = ({ base, child }: Composable<T>) => {
    stripRoundTrip(join, constructors, base, child);
  };
  const laws = [
    { title: "associativity", verify: checkAssociation },
    { title: "identity", verify: checkIdentity },
    { title: "concatenation and outer parts", verify: checkConcatenation },
    { title: "fold", verify: checkFold },
    { title: "strip round trip", verify: checkStrip },
  ];
  for (const law of laws) {
    const run = async () => {
      await checkTriples(constructors, root, law.verify);
    };
    await test(label + " " + law.title, run);
  }

  await test(label + " strip reassembles independent paths", async () => {
    let matched = 0;
    let unmatched = 0;
    const check = (prefix: Array<string>, suffix: Array<string>) => {
      const base = constructors.directory(
        names(constructors, ["a", ...prefix]),
      );
      const matching = constructors.directory(
        names(constructors, ["a", ...prefix, ...suffix]),
      );
      const different = constructors.directory(
        names(constructors, ["b", ...prefix, ...suffix]),
      );
      stripReassembly(join, constructors, base, matching, true);
      matched += 1;
      stripReassembly(join, constructors, base, different, false);
      unmatched += 1;
      const singleFile = constructors.file(name(constructors, "f"));
      const file = makePath({
        start: startOf(singleFile),
        endpoint: endpointOf(singleFile),
        segments: segmentsOf(matching).concat(segmentsOf(singleFile)),
      });
      stripReassembly(join, constructors, base, file, true);
      const absolute = makePath({
        start: startOf(root),
        endpoint: endpointOf(matching),
        segments: segmentsOf(matching),
      });
      const absoluteBase = makePath({
        start: startOf(root),
        endpoint: endpointOf(base),
        segments: segmentsOf(base),
      });
      stripReassembly(join, constructors, absoluteBase, absolute, true);
      stripReassembly(join, constructors, base, absolute, false);
      stripReassembly(join, constructors, absoluteBase, matching, false);
      stripReassembly(join, constructors, base, constructors.empty, false);
      const sameNamesAsFile = constructors.directory(segmentsOf(file));
      stripReassembly(join, constructors, sameNamesAsFile, file, false);
    };
    const words = wordsFor(targetOf(root));
    await fc.assert(fc.property(words, words, check));
    assert.ok(matched > 0);
    assert.ok(unmatched > 0);
  });
};

const wordsFor = (target: Target) =>
  target === "win32" || target === "native" ? windowsWord : word;
