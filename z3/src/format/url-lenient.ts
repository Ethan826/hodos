import { fail } from "../domain/result.ts";
import { expectedUrlEnd } from "./expected-word.ts";
import { invalidEncoding } from "./invalid-path.ts";
import type { NameReader, Reader } from "./parse.ts";
import { readGrammar, readText } from "./parse.ts";
import { emptyText } from "./render.ts";
import { decodeLenient } from "./url-encoding.ts";
import { locate, readNameWith } from "./url-parse.ts";
import { spelling } from "./url-syntax.ts";

/**
 * Matches one leading `./` followed by a character other than slash.
 * `./a` becomes `a`, `././` becomes `./`, and `.//a` stays as it is so the
 * reader can refuse its dot name. The empty relative spelling `./` stays.
 */
const urlLeadingDot = /^\.\/(?=[^/])/u;

/**
 * Matches a colon before the first slash, as in `https:example.test`.
 * A URL reader can take the part before the colon for a scheme, such as
 * the `https` in `https://example.test`. RFC 3986 also forbids the colon
 * after a prefix that cannot be a scheme, such as `12:30`. In `./a:b`
 * and `/a:b`, the slash comes first.
 * @see https://www.rfc-editor.org/rfc/rfc3986#section-4.2
 */
const colonInFirstName = /^[^/:]*:/u;

/** Uses the URL root and endpoint grammar with the chosen name reader. */
const readWithName = (readName: NameReader<"url">): Reader<"url"> =>
  readGrammar({ spelling, expectedEnd: expectedUrlEnd, readName, locate });

/** Reads the remaining spelling after removal of the optional prefix. */
const readNames = /* @__PURE__ */ readWithName(
  /* @__PURE__ */ readNameWith(decodeLenient),
);

/** Removes one leading `./`, for a directory and a file alike. */
const respell = (text: string) => text.replace(urlLeadingDot, emptyText);

/** Refuses the spelling of a name, whatever the name is. */
const refuseName: NameReader<"url"> = (_text, position) =>
  fail(invalidEncoding(position));

/**
 * Refuses a text that has a colon in its first name. A wrong start or end is
 * still reported first, as for any other text. Then the first name fails.
 */
const refuseColon = /* @__PURE__ */ readWithName(refuseName);

/** Chooses the reader before `./` is removed, so `./a:b` can be read. */
const readLenient: Reader<"url"> = (anchor, endpoint, text) => {
  if (colonInFirstName.test(text)) return refuseColon(anchor, endpoint, text);
  return readNames(anchor, endpoint, respell(text));
};

/**
 * Reads a URL pathname with the requested start and end, accepting lowercase
 * or needless escapes, literal `$&+,;=:@[]^|` and one leading `./` before a
 * character other than slash.
 * Refuses a literal colon in the first name of a relative text, with
 * `InvalidEncoding` at position 0. `./a:b` and `a%3Ab` are read.
 * It preserves all other slashes. Positions count names after the prefix is
 * dropped, and name indices count UTF-16 units of the decoded names.
 */
export const parseLenient: Reader<"url"> =
  /* @__PURE__ */ readText(readLenient);
