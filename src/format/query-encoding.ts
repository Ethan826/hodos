import type { Option } from "../domain/option.ts";
import { fromNullishOr, map } from "../domain/option.ts";
import { pipe } from "../domain/flow.ts";
import { escapedScalar } from "./url-encoding.ts";

/** What `encodeURIComponent` leaves as it is and RFC 3986 reserves. */
const leftRaw = /[!'()*]/gu;

/** Escapes are written with hexadecimal digits. */
const hexadecimal = 16;

const escapeAscii = (character: string): string =>
  "%" + character.charCodeAt(0).toString(hexadecimal).toUpperCase();

/** Escapes every character but the letters, digits and `- . _ ~`. */
export const encodeQuery = (text: string): string =>
  encodeURIComponent(text).replace(leftRaw, escapeAscii);

/** A plus in a query means a space, as in the forms of browsers. */
const plus = "+";
const space = " ";

/** Decodes a name or a value whose escapes were checked before. */
export const decodeQuery = (text: string): string =>
  decodeURIComponent(text.replaceAll(plus, space));

/**
 * Stands for each character of a good escape, so that `%C3%A9` becomes six
 * of these. The text keeps its length, and so the index of a broken escape
 * after it stays right. Any character but a percent sign would do.
 */
const filler = "x";

const fill = (escape: string): string => escape.replaceAll(/./gu, filler);

/** What is wrong with a query after its good escapes are filled in. */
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
