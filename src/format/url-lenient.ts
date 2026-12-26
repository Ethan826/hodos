import { fail } from "../domain/result.ts";
import { expectedUrlEnd } from "./expected-word.ts";
import { invalidEncoding } from "./invalid-path.ts";
import type { NameReader, Reader } from "./parse.ts";
import { lenientWith, parseWith, readText } from "./parse.ts";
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
 * Matches a colon before the first slash, as in `http:/etc/passwd`. A URL
 * reader takes the word before that colon for a scheme (the `https` of
 * `https://example.test`), so the rest leads somewhere else. RFC 3986
 * forbids the colon there, even after a word that cannot be a scheme, such
 * as `12:30`. It says to write `./a:b`, which does not match, because a slash
 * comes before the colon. An absolute text such as `/a:b` does not match
 * for the same reason.
 * @see https://www.rfc-editor.org/rfc/rfc3986#section-4.2
 */
const colonInFirstName = /^[^/]*:/u;

/**
 * Reads the remaining spelling after removal of the optional prefix.
 */
const readNames = /* @__PURE__ */ parseWith<"url">({
  spelling,
  expectedEnd: expectedUrlEnd,
  readName: /* @__PURE__ */ readNameWith(decodeLenient),
  locate,
});

/** Removes one leading `./`, for a directory and a file alike. */
const respell = () => (text: string) => text.replace(urlLeadingDot, emptyText);

/** Reads a text that cannot be taken for one with a scheme. */
const readPlain = /* @__PURE__ */ lenientWith(readNames, respell);

/** Refuses the spelling of a name, whatever the name is. */
const refuseName: NameReader<"url"> = (_text, position) =>
  fail(invalidEncoding(position));

/**
 * Refuses a text that has a colon in its first name. A wrong start or end is
 * still reported first, as for any other text. Then the first name fails.
 */
const refuseColon = /* @__PURE__ */ parseWith<"url">({
  spelling,
  expectedEnd: expectedUrlEnd,
  readName: refuseName,
  locate,
});

/** Chooses the reader before `./` is removed, so `./a:b` can be read. */
const readLenient: Reader<"url"> = (anchor, endpoint, text) => {
  const read = colonInFirstName.test(text) ? refuseColon : readPlain;
  return read(anchor, endpoint, text);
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
