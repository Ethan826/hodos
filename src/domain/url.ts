import type { RootedConstructors, Vocabulary } from "./constructors.ts"
import {
  directoryFromIn, directoryIn, emptySegments, fileIn, rootIn,
} from "./constructors.ts"
import { admit } from "./segment.ts"
import { urlRefusedCharacter } from "./segment-rules.ts"
import { singleRoot } from "./start.ts"

/** The constructors that this module makes one by one. */
type Url = RootedConstructors<"url">

/** The words of this target for the two ends of a path. */
const vocabulary: Vocabulary<"url"> = {
  target: "url",
  directory: "trailingSlash",
  file: "noTrailingSlash",
}

/** The relative directory with no names. Appending it changes nothing. */
export const empty: Url["empty"] =
  /* @__PURE__ */ (/* @__PURE__ */ directoryIn(vocabulary))(emptySegments)

/** The absolute directory with no names. */
export const root: Url["root"] =
  /* @__PURE__ */ (/* @__PURE__ */ rootIn(vocabulary))(
    /* @__PURE__ */ singleRoot("url"),
  )

/**
 * Checks a text and makes it a name. It takes decoded text. A valid name
 * gives no protection against servers that decode a URL more than once.
 */
export const segment: Url["segment"] =
  /* @__PURE__ */ admit("url", urlRefusedCharacter)

/** The relative directory reached through the names, in order. */
export const directory: Url["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Url["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment)

/** The relative file with one name. Append it to a directory. */
export const file: Url["file"] = /* @__PURE__ */ fileIn(vocabulary)
