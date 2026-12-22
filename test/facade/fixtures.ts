import assert from "node:assert/strict"
import type {
  Anchor, AnyPath, Constructors, DirectoryEndpoint, Endpoint, FileEndpoint,
  Path, RootedConstructors,
  Segment, Target,
} from "../../src/facade/index.ts"
import {
  anchorOf, endpointOf, segmentsOf, targetOf, textOf, win32,
} from "../../src/facade/index.ts"
import { rootOf } from "../../src/domain/path.ts"

/** The independently specified endpoints of a target. */
export interface Vocabulary<T extends Target> {
  readonly target: T
  readonly directory: DirectoryEndpoint<T>
  readonly file: FileEndpoint<T>
}

/** The two call styles share this composition signature. */
export type AppendFor<T extends Target> = <
  A extends Anchor, E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => Path<T, A, E>

const share = win32.share("server", "docs")
assert.ok("success" in share)

/** Windows with a drive as the root, for the laws that need one. */
export const onDrive: RootedConstructors<"win32"> = {
  ...win32, root: win32.drive("C"),
}

/** Windows with a share as the root. */
export const onShare: RootedConstructors<"win32"> = {
  ...win32, root: share.success,
}

/** Extracts a name from a successful admission of a valid test input. */
export const name = <T extends Target>(
  constructors: Constructors<T>, text: string,
): Segment<T> => {
  const result = constructors.segment(text)
  assert.ok("success" in result, text)
  return result.success
}

/** Admits each given text in order. */
export const names = <T extends Target>(
  constructors: Constructors<T>, texts: ReadonlyArray<string>,
) => {
  const admitName = (text: string) => name(constructors, text)
  return texts.map(admitName)
}

/** Reads the ordered texts without using path equality. */
export const textsOf = <T extends Target>(path: AnyPath<T>) =>
  segmentsOf(path).map(textOf)

/** Reads all observable parts of a path. */
export const partsOf = <T extends Target>(path: AnyPath<T>) => ({
  target: targetOf(path),
  root: rootOf(path),
  anchor: anchorOf(path),
  endpoint: endpointOf(path),
  texts: textsOf(path),
})

/**
 * Compares length and every expected text in order. A boolean comparison
 * avoids the quadratic memory cost of Node's array diff on long paths.
 */
export const sameTexts = (
  actual: ReadonlyArray<string>, expected: ReadonlyArray<string>,
) => {
  const matches = (text: string, index: number) => text === actual[index]
  return actual.length === expected.length && expected.every(matches)
}

/** Every text of up to `length` characters over an alphabet. */
export const shortTexts = (alphabet: ReadonlyArray<string>, length: number) => {
  const texts = [""]
  let level = [""]
  for (let size = 1; size <= length; size += 1) {
    const extend = (start: string) => {
      const add = (character: string) => start + character
      return alphabet.map(add)
    }
    level = level.flatMap(extend)
    texts.push(...level)
  }
  return texts
}
