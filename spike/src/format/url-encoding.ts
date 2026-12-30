import type { InvalidPath } from "./invalid-path.ts";
import { pipe } from "../domain/flow.ts";
import { invalidEncoding } from "./invalid-path.ts";
import type { Result } from "../domain/result.ts";
import { fail, filterOrFail, succeed } from "../domain/result.ts";
import { emptyText } from "./render.ts";

/**
 * One hexadecimal digit (`0`–`9` or `A`–`F`, in either case via the `i` flag).
 */
const hex = "[0-9A-F]";

/**
 * UTF-8 encodes a character as one to four bytes. After the first byte,
 * each additional byte (a continuation byte) is 80 to BF, such as `%A9`
 * in `%C3%A9`.
 */
const continuation = "%[89AB]" + hex;

/**
 * Matches one Unicode scalar (a character code from U+0000 to U+10FFFF
 * excluding surrogate codes), written as one to four escaped UTF-8 bytes.
 * For example, `%C3%A9` matches. `%C0%AF` fails because it is an overlong
 * encoding (a slash written in more bytes than it needs), and `%ED%A0%80`
 * fails because it encodes a surrogate code. The nine rows below follow
 * Unicode 17.0 table 3-7, including the restricted second bytes at E0,
 * ED, F0 and F4.
 *
 * Global replacement scans each match with fixed stack depth even for
 * very long names.
 * @see Unicode 17.0, section 3.9, table 3-7
 * https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/
 */
export const escapedScalar = /* @__PURE__ */ new RegExp(
  [
    "%[0-7]" + hex,
    "(?:%C[2-9A-F]|%D" + hex + ")" + continuation,
    "%E0%[AB]" + hex + continuation,
    "%E[1-9ABC]" + continuation + continuation,
    "%ED%[89]" + hex + continuation,
    "%E[EF]" + continuation + continuation,
    "%F0%[9AB]" + hex + continuation + continuation,
    "%F[1-3]" + continuation + continuation + continuation,
    "%F4%8" + hex + continuation + continuation,
  ].join("|"),
  "giu",
);

/**
 * Matches anything outside A–Z, a–z, 0–9 and `_ . ! ~ * ' ( ) -`,
 * the characters `encodeURIComponent` leaves unescaped.
 */
const strictRaw = /[^A-Za-z0-9_.!~*'()-]/u;

/**
 * Matches characters outside the strict set and the additional literal
 * characters `$ & + , ; = : @ [ ] ^ |`. A plus stays a plus (`a+b` gives
 * `a+b`). RFC 3986 does not allow `[`, `]`, `^` or `|` in a path, but
 * browsers follow the WHATWG URL standard, which sends `[`, `]` and `|`
 * without escapes. The WHATWG path encode set now includes `^`. Measurements
 * of `URL` show that Node 22.15.0 through 22.21.1 leave `^` literal in a
 * pathname and Node 24.11.1 through 26.7.0 write `%5E`. We accept both forms.
 * Spaces, `?`, `#` and non-ASCII characters still require escapes.
 * @see https://url.spec.whatwg.org/#path-percent-encode-set
 */
const lenientRaw = /[^A-Za-z0-9_.!~*'()$&+,;=:@[\]^|-]/u;

/**
 * Decodes one name after checking UTF-8 and raw characters. The re-encoding
 * comparison rejects needless escapes (`%41`) and lowercase hex (`%c3%a9`)
 * before the caller applies the decoded name rules.
 */
export const decodeStrict = (
  text: string,
  position: number,
): Result<string, InvalidPath<"url">> => {
  const canonical = (decoded: string) => encodeURIComponent(decoded) === text;
  const refused = () => invalidEncoding(position);
  return pipe(
    decodeWith(strictRaw, text, position),
    filterOrFail(canonical, refused),
  );
};

/** Decodes one name with the additional accepted literal spellings. */
export const decodeLenient = (
  text: string,
  position: number,
): Result<string, InvalidPath<"url">> => decodeWith(lenientRaw, text, position);

/**
 * Any raw character outside the permitted set makes decoding invalid.
 * Once valid scalar escapes are removed, a remaining percent sign is
 * part of a malformed escape or invalid UTF-8.
 */
const decodeWith = (
  refusedRaw: RegExp,
  text: string,
  position: number,
): Result<string, InvalidPath<"url">> => {
  const residue = text.replace(escapedScalar, emptyText);
  return refusedRaw.test(residue)
    ? fail(invalidEncoding(position))
    : succeed(decodeURIComponent(text));
};
