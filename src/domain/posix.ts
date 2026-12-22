import type { RootedConstructors, Vocabulary } from "./constructors.ts"
import {
  directoryFromIn, directoryIn, emptySegments, fileIn, rootIn,
} from "./constructors.ts"
import { admit } from "./segment.ts"
import { posixRefusedCharacter } from "./segment-rules.ts"
import { singleRoot } from "./start.ts"

/** The constructors that this module makes one by one. */
type Posix = RootedConstructors<"posix">

/** The words of this target for the two ends of a path. */
const vocabulary: Vocabulary<"posix"> = {
  target: "posix",
  directory: "dir",
  file: "file",
}

/** The relative directory with no names. Appending it changes nothing. */
export const empty: Posix["empty"] =
  /* @__PURE__ */ (/* @__PURE__ */ directoryIn(vocabulary))(emptySegments)

/** The absolute directory with no names. */
export const root: Posix["root"] =
  /* @__PURE__ */ (/* @__PURE__ */ rootIn(vocabulary))(
    /* @__PURE__ */ singleRoot("posix"),
  )

/**
 * Checks a text and makes it a name. A valid name gives no protection
 * against symbolic links, or file systems that ignore letter case or
 * Unicode form.
 */
export const segment: Posix["segment"] =
  /* @__PURE__ */ admit("posix", posixRefusedCharacter)

/** The relative directory reached through the names, in order. */
export const directory: Posix["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Posix["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment)

/** The relative file with one name. Append it to a directory. */
export const file: Posix["file"] = /* @__PURE__ */ fileIn(vocabulary)
