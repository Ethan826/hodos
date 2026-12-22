import type { Constructors, Vocabulary } from "./constructors.ts"
import {
  directoryFromIn, directoryIn, emptySegments, fileIn, rootIn,
} from "./constructors.ts"
import type { Path } from "./path.ts"
import type { Result } from "./result.ts"
import { map } from "./result.ts"
import type { DriveLetter, InvalidShare } from "./start.ts"
import { driveStart, shareStart } from "./start.ts"
import { segment } from "./win32-names.ts"

/** The common Windows name and relative path constructors. */
type Windows = Constructors<"win32">

/** The Windows target and its endpoint vocabulary. */
const vocabulary: Vocabulary<"win32"> = {
  target: "win32", directory: "dir", file: "file",
}

/** The relative directory with no names. */
export const empty: Windows["empty"] =
  /* @__PURE__ */ (/* @__PURE__ */ directoryIn(vocabulary))(emptySegments)

/** The relative directory reached through the names, in order. */
export const directory: Windows["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/** The first name failure or the directory of the texts in order. */
export const directoryFrom: Windows["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment)

/** The relative file with one name. */
export const file: Windows["file"] = /* @__PURE__ */ fileIn(vocabulary)

/** Makes the root directory of a drive from one capital ASCII letter. */
export const drive = (letter: DriveLetter): Path<"win32", "abs", "dir"> =>
  rootAt(driveStart(letter))

/**
 * Makes a share root, preserving the spelling of the server and share.
 * The server starts with an ASCII letter or digit, followed by ASCII
 * letters, digits, dots, hyphens or underscores. The share is a valid
 * Windows name other than the whole names `pipe` and `mailslot` in any
 * mix of ASCII letter case. A server fault precedes a share name fault.
 */
export const share = (
  server: string, name: string,
): Result<Path<"win32", "abs", "dir">, InvalidShare> =>
  map(rootAt)(shareStart(server, name))

/** Makes a root directory at an admitted Windows start. */
const rootAt = /* @__PURE__ */ rootIn(vocabulary)
