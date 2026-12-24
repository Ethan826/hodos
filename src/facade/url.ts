import { flow } from "../domain/flow.ts"
import { directoryFrom as readDirectory, segment as readSegment } from
  "../domain/url.ts"
import { parse as readPath } from "../format/url-parse.ts"
import { parseLenient as readLenient } from "../format/url-lenient.ts"
import {
  commonSegment, urlText, urlPath,
} from "../format/public-failure.ts"
import type { Constructors } from "./constructors.ts"
import { safeReader, toSafe } from "./safe-result.ts"
import { dataOrThrow, throwingReader } from "./throwing.ts"

export { directory, empty, file, root } from "../domain/url.ts"
export { render } from "../format/url-render.ts"

/** The constructors of this target. */
type ThisTarget = Constructors<"url">

/**
 * Checks decoded text and returns a URL name (`é`, for example) or its
 * failure.
 * Refuses empty names, `.` and `..`, slash, backslash, U+0000 to U+001F,
 * U+007F and unpaired surrogates. A valid name gives no protection against
 * servers that decode a URL more than once.
 */
export const safeSegment: ThisTarget["safeSegment"] = /* @__PURE__ */
  flow(readSegment, /* @__PURE__ */ toSafe(commonSegment))

/**
 * Makes a URL name from decoded text according to `safeSegment`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeSegment` and whose message lists only the failure codes.
 */
export const segment: ThisTarget["segment"] =
  /* @__PURE__ */ flow(safeSegment, dataOrThrow)

/**
 * Checks each decoded text as `safeSegment` does and makes the relative
 * directory reached through them, in order. Returns only the first failure,
 * with code `InvalidName`, its zero-based name position and the reason.
 * An empty list makes `empty`.
 */
export const safeDirectoryFrom: ThisTarget["safeDirectoryFrom"] =
  /* @__PURE__ */ flow(readDirectory, /* @__PURE__ */ toSafe(urlText))

/**
 * Makes a relative URL path ending with a slash from decoded texts
 * according to `safeDirectoryFrom`. Its type retains `rel` and
 * `trailingSlash`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeDirectoryFrom` and whose message lists only the failure codes.
 */
export const directoryFrom: ThisTarget["directoryFrom"] =
  /* @__PURE__ */ flow(safeDirectoryFrom, dataOrThrow)

/**
 * Reads exactly the URL pathname `url.render` writes. The caller specifies
 * absolute or relative and the presence or absence of a trailing slash.
 * The requested anchor and endpoint are retained in the path type.
 *
 * Checks the root, the requested start and end, then each name in order,
 * returning the first failure. Each name's UTF-8 is checked before decoding,
 * then its rendered spelling and decoded value are checked. Name positions
 * count from zero. Name indices count JavaScript string units (UTF-16)
 * of the decoded name.
 */
export const safeParse =
  /* @__PURE__ */ safeReader<"url">(readPath, urlPath)

/**
 * Reads exactly the pathname that `url.render` writes, keeping the
 * requested anchor and endpoint in the path type. See `safeParse` for
 * the full rules.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParse` and whose message lists only the failure codes.
 */
export const parse = /* @__PURE__ */ throwingReader<"url">(safeParse)

/**
 * Reads a URL pathname with the requested start and end, accepting
 * lower-case hex digits and unnecessary percent escapes, the literal
 * characters `$&+,;=:@` and one leading `./` before a character other than
 * slash. Preserves all other slashes.
 * The requested anchor and endpoint are retained in the path type.
 * Checks the root, anchor, endpoint and names in that order, checking
 * each name's encoding before its decoded value. Positions count names
 * from zero after the prefix is dropped, and name indices count UTF-16
 * units of the decoded names.
 */
export const safeParseLenient =
  /* @__PURE__ */ safeReader<"url">(readLenient, urlPath)

/**
 * Reads URL pathnames with the extra spellings accepted by
 * `safeParseLenient`, keeping the requested anchor and endpoint in the
 * path type.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParseLenient` and whose message lists only the failure codes.
 */
export const parseLenient =
  /* @__PURE__ */ throwingReader<"url">(safeParseLenient)
