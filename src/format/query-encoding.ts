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

/** Any character that is not a percent sign. It keeps the indices. */
const filler = "x";

const fill = (escape: string): string => escape.replaceAll(/./gu, filler);

/** What is wrong with a query after its good escapes are filled in. */
const broken = /[%\p{Surrogate}]/u;

const indexOf = ({ index }: RegExpExecArray): number => index;

/** The index of the first broken escape or half of a surrogate pair. */
export const firstBrokenEscape = (text: string): Option<number> =>
  pipe(
    broken.exec(text.replace(escapedScalar, fill)),
    fromNullishOr,
    map(indexOf),
  );
