/**
 * Hodos handles just the path of a URL (`/api/docs` in
 * `https://example.test/api/docs?q=1#top`). An absolute path starts with
 * `/`, and a relative path starts at a location supplied by the caller.
 * A trailing slash may identify a different page (`/docs/` and `/docs`),
 * so the two endings are separate types.
 *
 * Names store decoded characters such as `é`. Rendering uses percent-encoding,
 * writing bytes as a percent sign and two hexadecimal digits (`%C3%A9` is
 * two bytes), so characters with special URL meanings remain names. A `?`
 * inside a name is written `%3F` and does not start the query.
 * The canonical spelling is the unique spelling Hodos writes.
 *
 * Hodos refuses `//` at the start because it introduces the authority
 * (the server, as in `//example.test/docs`). The query (`?q=1`), fragment
 * (`#top`) and server belong outside this path type.
 */
import type { RootedConstructors, Vocabulary } from "./constructors.ts";
import {
  directoryFromIn,
  directoryIn,
  emptySegments,
  fileIn,
  rootIn,
} from "./constructors.ts";
import { admit } from "./segment.ts";
import { urlRefusedCharacter } from "./segment-rules.ts";
import { singleRoot } from "./start.ts";

/** The constructors that this module makes one by one. */
type Url = RootedConstructors<"url">;

/** The words of this target for the two ends of a path. */
export const vocabulary: Vocabulary<"url"> = {
  target: "url",
  directory: "trailingSlash",
  file: "noTrailingSlash",
};

/**
 * Checks decoded text and makes it a URL name (`é`, for example). Refuses
 * empty text, `.` and `..`, unpaired surrogates, slash, backslash and the
 * character codes U+0000–U+001F and U+007F. A valid name
 * gives no protection against servers that decode a URL more than once.
 */
export const segment: Url["segment"] = /* @__PURE__ */ admit(
  "url",
  urlRefusedCharacter,
);

/** The relative directory reached through the names, in order. */
export const directory: Url["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary);

/**
 * The relative directory with no names. Appending it changes nothing.
 */
export const empty: Url["empty"] = /* @__PURE__ */ directory(emptySegments);

/**
 * Makes an absolute directory from the URL start.
 */
const rootAt = /* @__PURE__ */ rootIn(vocabulary);

/**
 * The absolute directory with no names.
 */
export const root: Url["root"] = /* @__PURE__ */ rootAt(
  /* @__PURE__ */ singleRoot("url"),
);

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Url["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment);

/** The relative file with one name. Append it to a directory. */
export const file: Url["file"] = /* @__PURE__ */ fileIn(vocabulary);
