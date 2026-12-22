import assert from "node:assert/strict"
import type {
  Anchor, AnyPath, Constructors, DirectoryEndpoint, Endpoint, FileEndpoint,
  Path,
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
  anchor: anchorOf(path),
  endpoint: endpointOf(path),
  texts: textsOf(path),
})

/** Observes the sealed root directly as well as all other path parts. */
export const rootedPartsOf = <T extends Target>(path: AnyPath<T>) => ({
  ...partsOf(path),
  root: rootOf(path),
})

/** Constructs a share for a valid fixture. */
export const share = (server: string, name: string) => {
  const result = win32.share(server, name)
  assert.ok("success" in result)
  return result.success
}

/** Roots differing independently in drive, server, share and case. */
export const windowsRoots = [
  win32.drive("C"), win32.drive("Z"),
  share("server", "docs"), share("Server", "docs"),
  share("server", "Docs"), share("backup", "docs"), share("server", "data"),
]

/** Enumerates every word of up to the given number of alphabet pieces. */
export const shortTexts = (alphabet: ReadonlyArray<string>, size: number) => {
  let level = [""]
  const words = [...level]
  for (let length = 1; length <= size; length += 1) {
    const extend = (prefix: string) => {
      const addPiece = (piece: string) => prefix + piece
      return alphabet.map(addPiece)
    }
    level = level.flatMap(extend)
    words.push(...level)
  }
  return words
}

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
