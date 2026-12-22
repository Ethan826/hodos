import type { RootedConstructors, Vocabulary } from "./constructors.ts"
import { directoryFromIn, directoryIn, fileIn, rootIn } from "./constructors.ts"
import { names } from "./posix-names.ts"
import { admit } from "./segment.ts"

/** The constructors that this module makes one by one. */
type Posix = RootedConstructors<"posix">

/** The words of this target for the two ends of a path. */
export const vocabulary: Vocabulary<"posix"> = {
  target: "posix",
  directory: "dir",
  file: "file",
}

/**
 * Checks a text and makes it a name. A valid name gives no protection
 * against symbolic links, or file systems that ignore letter case or
 * Unicode form.
 */
export const segment: Posix["segment"] = /* @__PURE__ */ admit(names)

/** The relative directory reached through the names, in order. */
export const directory: Posix["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/** The relative directory with no names. Appending it changes nothing. */
export const empty: Posix["empty"] = /* @__PURE__ */ directory([])

/** The absolute directory with no names. */
export const root: Posix["root"] =
  /* @__PURE__ */ rootIn(vocabulary)([""])

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Posix["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, names)

/** The relative file with one name. Append it to a directory. */
export const file: Posix["file"] = /* @__PURE__ */ fileIn(vocabulary)
