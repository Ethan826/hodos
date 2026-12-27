import { segmentsOf, textOf, url } from "../../src/facade/index.ts";
import { bytesOf, decodeStrictly } from "./oracle-decoders.fixtures.ts";

/** The decoded names of a pathname, or `undefined` for a refusal. */
export type Names = ReadonlyArray<string> | undefined;

/** Reads a pathname, such as `/a%20b`. */
type ReadNames = (pathname: string) => Names;

/** The names that Hodos reads. The end of the text says what to ask for. */
export const readWithHodos: ReadNames = pathname => {
  const end = pathname.endsWith("/") ? "trailingSlash" : "noTrailingSlash";
  const read = url.safeParseLenient("abs", end, pathname);
  return read.success ? segmentsOf(read.data).map(textOf) : undefined;
};

/** Separators and ASCII controls that a decoded name cannot contain. */
const refused = /[/\\]|(?=\p{ASCII})\p{Cc}/u;
const isName = (text: string | undefined): text is string =>
  text !== undefined
  && text !== ""
  && text !== "."
  && text !== ".."
  && !refused.test(text);

/** A percent sign that starts no escape. `URL` leaves it as it is. */
const strayPercent = /%(?![0-9a-f]{2})/iu;

/**
 * Splits a pathname from `URL` at each slash and decodes each name as UTF-8.
 * Rejects stray percent signs, invalid UTF-8, empty names, `.` and `..`, and
 * names with decoded separators or ASCII controls.
 */
export const readWithPlatform: ReadNames = pathname => {
  const pieces = pathname.slice(1).split("/");
  const named = pathname.endsWith("/") ? pieces.slice(0, -1) : pieces;
  const decodePiece = (piece: string) => decodeStrictly(bytesOf(piece));
  const names = named.map(decodePiece);
  return !strayPercent.test(pathname) && names.every(isName)
    ? names
    : undefined;
};

/** The pathname that `URL` makes of a text after the host. */
export const pathnameOf = (text: string): string =>
  new URL("http://host.test" + text).pathname;

/** The pathnames that the two readers read differently. */
export const disputedPathnames = (
  pathnames: ReadonlyArray<string>,
  read: ReadNames,
): ReadonlyArray<string> => {
  const isDisputed = (pathname: string) =>
    JSON.stringify(read(pathname))
    !== JSON.stringify(readWithPlatform(pathname));
  return pathnames.filter(isDisputed);
};
