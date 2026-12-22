import type { RootedConstructors, Vocabulary } from "./constructors.ts"
import { directoryFromIn, directoryIn, fileIn, rootIn } from "./constructors.ts"
import { names } from "./url-names.ts"
import { admit } from "./segment.ts"

/** The constructors that this module makes one by one. */
type Url = RootedConstructors<"url">

/** The words of this target for the two ends of a path. */
export const vocabulary: Vocabulary<"url"> = {
  target: "url",
  directory: "trailingSlash",
  file: "noTrailingSlash",
}

/**
 * Checks a text and makes it a name. It takes decoded text. A valid name
 * gives no protection against servers that decode a URL more than once.
 */
export const segment: Url["segment"] = /* @__PURE__ */ admit(names)

/** The relative directory reached through the names, in order. */
export const directory: Url["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary)

/** The relative directory with no names. Appending it changes nothing. */
export const empty: Url["empty"] = /* @__PURE__ */ directory([])

/** The absolute directory with no names. */
export const root: Url["root"] =
  /* @__PURE__ */ rootIn(vocabulary)([""])

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Url["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, names)

/** The relative file with one name. Append it to a directory. */
export const file: Url["file"] = /* @__PURE__ */ fileIn(vocabulary)
