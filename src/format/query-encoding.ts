import type { Option } from "../domain/option.ts";
import { fromNullishOr, map } from "../domain/option.ts";
import { pipe } from "../domain/flow.ts";
import { escapedScalar } from "./url-encoding.ts";

/** These five characters need escaping beyond what encodeURIComponent does. */
const leftRaw = /[!'()*]/gu;

/** Escapes are written with hexadecimal digits. */
const hexadecimal = 16;

const escapeAscii = (character: string): string =>
  "%" + character.charCodeAt(0).toString(hexadecimal).toUpperCase();

/**
 * Leaves ASCII letters, digits and `- . _ ~` as written. Every other
 * character becomes the UTF-8 bytes for that character, each written as
 * `%` and two hexadecimal digits. For example, `é` becomes `%C3%A9`,
 * a space becomes `%20`, and a literal plus becomes `%2B`.
 */
export const encodeQuery = (text: string): string =>
  encodeURIComponent(text).replace(leftRaw, escapeAscii);

/** A plus in a query means a space, as in the forms of browsers. */
const plus = "+";
const space = " ";

/**
 * Decodes a checked query name or value. A raw `+` means space, as in
 * browser form submissions. `%2B` still gives a literal plus because
 * escape decoding comes after this replacement.
 */
export const decodeQuery = (text: string): string =>
  decodeURIComponent(text.replaceAll(plus, space));

/**
 * Stands for each character of a good escape, so that `%C3%A9` becomes six
 * of these. The text keeps its length, and so the index of a broken escape
 * after it stays right. Any character but a percent sign would do.
 */
const filler = "x";

const fill = (escape: string): string => escape.replaceAll(/./gu, filler);

/**
 * After valid escapes are filled in, a remaining percent sign starts a
 * broken escape. A lone UTF-16 unit such as `"\uD800"` is also invalid
 * because it has no UTF-8 representation.
 */
const broken = /[%\p{Surrogate}]/u;

const indexOf = ({ index }: RegExpExecArray): number => index;

/**
 * The index of the first broken escape or half of a surrogate pair. It counts
 * UTF-16 code units, as `text[index]` does, so `😀` counts as two.
 */
export const firstBrokenEscape = (text: string): Option<number> =>
  pipe(
    broken.exec(text.replace(escapedScalar, fill)),
    fromNullishOr,
    map(indexOf),
  );
