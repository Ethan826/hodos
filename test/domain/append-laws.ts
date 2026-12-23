import assert from "node:assert/strict"
import type { Constructors } from "../../src/domain/constructors.ts"
import type { Path } from "../../src/domain/path.ts"
import {
  anchorOf, endpointOf, makePath, rootWordsOf, segmentsOf, startOf, targetOf,
} from "../../src/domain/path.ts"
import type {
  Anchor, DirectoryEndpoint, Endpoint, Target,
} from "../../src/domain/target.ts"
import type { AppendFor } from "./fixtures.ts"
import { rootedPartsOf as partsOf, textsOf } from "./fixtures.ts"

const stringIdentity = ""

/** Checks composition over any three composable paths. */
export const associative = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  start: Path<T, Anchor, DirectoryEndpoint<T>>,
  middle: Path<T, "rel", DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => {
  const left = join(join(start, middle), child)
  const right = join(start, join(middle, child))
  assert.deepEqual(partsOf(left), partsOf(right))
}

/** Checks the exposed identities at the directory object. */
export const identity = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  constructors: Constructors<T>,
  start: Path<T, Anchor, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => {
  assert.deepEqual(partsOf(join(start, constructors.empty)), partsOf(start))
  assert.deepEqual(partsOf(join(constructors.empty, child)), partsOf(child))
}

/** Composition preserves the outer endpoints and concatenates the words. */
export const concatenation = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  base: Path<T, Anchor, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => {
  assert.deepEqual(partsOf(join(base, child)), {
    root: rootWordsOf(base),
    target: targetOf(base),
    anchor: anchorOf(base),
    endpoint: endpointOf(child),
    texts: [...textsOf(base), ...textsOf(child)],
  })
}

/** Folding by string concatenation preserves composition. */
export const fold = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  base: Path<T, Anchor, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => {
  assert.equal(
    textsOf(join(base, child)).join(stringIdentity),
    textsOf(base).join(stringIdentity) + textsOf(child).join(stringIdentity),
  )
}

/**
 * Removes a directory prefix where the anchors agree and a legal
 * relative remainder exists. A file remainder must have a final name.
 */
export const strip = <T extends Target, E extends Endpoint<T>>(
  constructors: Constructors<T>,
  prefix: Path<T, Anchor, DirectoryEndpoint<T>>,
  path: Path<T, Anchor, E>,
): Path<T, "rel", E> | undefined => {
  const prefixTexts = textsOf(prefix)
  const pathTexts = textsOf(path)
  const matches = (text: string, index: number) => text === pathTexts[index]
  const root = rootWordsOf(path)
  const prefixRoot = rootWordsOf(prefix)
  const sameRoot = (word: string, index: number) => word === root[index]
  if (anchorOf(prefix) !== anchorOf(path) || !prefixTexts.every(matches)
    || prefixRoot.length !== root.length || !prefixRoot.every(sameRoot)) {
    return undefined
  }
  const remaining = segmentsOf(path).slice(prefixTexts.length)
  if (endpointOf(path) !== endpointOf(constructors.empty)
    && remaining.length === 0) {
    return undefined
  }
  return makePath({
    start: startOf(constructors.empty),
    endpoint: endpointOf(path),
    segments: remaining,
  })
}

/** Stripping a base from its composition recovers the child. */
export const stripRoundTrip = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  constructors: Constructors<T>,
  base: Path<T, Anchor, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => {
  const stripped = strip(constructors, base, join(base, child))
  assert.ok(stripped !== undefined, "composition has the base as a prefix")
  assert.deepEqual(partsOf(stripped), partsOf(child))
}

/** Reassembling any independently built matching path recovers it. */
export const stripReassembly = <T extends Target, E extends Endpoint<T>>(
  join: AppendFor<T>,
  constructors: Constructors<T>,
  base: Path<T, Anchor, DirectoryEndpoint<T>>,
  path: Path<T, Anchor, E>,
  matches: boolean,
) => {
  const stripped = strip(constructors, base, path)
  assert.equal(stripped !== undefined, matches)
  if (stripped !== undefined) {
    assert.deepEqual(partsOf(join(base, stripped)), partsOf(path))
  }
}
