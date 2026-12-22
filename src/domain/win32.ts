import type { Constructors, Vocabulary } from "./constructors.ts"
import { directoryFromIn, directoryIn, fileIn, rootIn } from "./constructors.ts"
import type { Path } from "./path.ts"
import type { Result } from "./result.ts"
import { map } from "./result.ts"
import { admit } from "./segment.ts"
import { names } from "./win32-names.ts"
import type { DriveLetter, InvalidShare } from "./win32-roots.ts"
import { shareRoot } from "./win32-roots.ts"

/** The constructors that this module makes one by one. */
type Windows = Constructors<"win32">

/** The words of this target for the two ends of a path. */
export const vocabulary: Vocabulary<"win32"> = {
  target: "win32",
  directory: "dir",
  file: "file",
}

/**
 * Checks a text and makes it a name. A valid name gives no protection
 * against symbolic links, or file systems that ignore letter case or
 * Unicode form.
 */
export const segment: Windows["segment"] = /* @__PURE__ */ admit(names)

/** The relative directory reached through the names, in order. */
export const directory: Windows["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/** The relative directory with no names. Appending it changes nothing. */
export const empty: Windows["empty"] = /* @__PURE__ */ directory([])

/** The top directory of a drive, such as `C:\`. */
export const drive = (letter: DriveLetter): Path<"win32", "abs", "dir"> =>
  rootAt([letter + ":"])

/**
 * The top directory of a shared folder, such as `\\server\docs\`. The
 * server is an ASCII host name, and the share follows the rules for names. The
 * shares `pipe` and `mailslot` are refused, because they hold no files.
 */
export const share = (
  server: string,
  name: string,
): Result<Path<"win32", "abs", "dir">, InvalidShare> =>
  map(rootAt)(shareRoot(server, name))

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Windows["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, names)

/** The relative file with one name. Append it to a directory. */
export const file: Windows["file"] = /* @__PURE__ */ fileIn(vocabulary)

/** Makes the top directory that a root names. */
const rootAt = /* @__PURE__ */ rootIn(vocabulary)
