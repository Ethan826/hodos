import { flow } from "../domain/flow.ts"
import { directoryFrom as readDirectory, segment as readSegment } from
  "../domain/posix.ts"
import { parse as readPath } from "../format/posix-parse.ts"
import { parseLenient as readLenient } from "../format/posix-lenient.ts"
import {
  commonSegment, posixText, posixPath,
} from "../format/public-failure.ts"
import type { Constructors } from "./constructors.ts"
import { safeReader, toSafe } from "./safe-result.ts"
import { dataOrThrow, throwingReader } from "./throwing.ts"

export { directory, empty, file, root } from "../domain/posix.ts"
export { render } from "../format/posix-render.ts"
export { fromWin32 } from "../features/from-win32.ts"

/** The constructors of this target. */
type ThisTarget = Constructors<"posix">

/**
 * Checks a text and returns a POSIX name or its failure. Refuses empty
 * text, `.` and `..`, slash, NUL (U+0000) and unpaired surrogates.
 * A valid name gives no protection against symbolic links, or file systems
 * that ignore letter case or Unicode form.
 */
export const safeSegment: ThisTarget["safeSegment"] = /* @__PURE__ */
  flow(readSegment, /* @__PURE__ */ toSafe(commonSegment))

/**
 * Makes a POSIX name from text according to `safeSegment`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeSegment` and whose message lists only the failure codes.
 */
export const segment: ThisTarget["segment"] =
  /* @__PURE__ */ flow(safeSegment, dataOrThrow)

/**
 * Checks each text as `safeSegment` does and makes the relative directory
 * reached through them, in order. Returns only the first failure, with
 * code `InvalidName`, its zero-based name position and the reason.
 * An empty list makes `empty`.
 */
export const safeDirectoryFrom: ThisTarget["safeDirectoryFrom"] =
  /* @__PURE__ */ flow(readDirectory, /* @__PURE__ */ toSafe(posixText))

/**
 * Makes a relative directory from texts according to `safeDirectoryFrom`,
 * retaining `rel` and `dir` in the path type.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeDirectoryFrom` and whose message lists only the failure codes.
 */
export const directoryFrom: ThisTarget["directoryFrom"] =
  /* @__PURE__ */ flow(safeDirectoryFrom, dataOrThrow)

/**
 * Reads exactly the POSIX text that `posix.render` writes. The caller
 * specifies the anchor (absolute or relative) and endpoint (dir or file).
 * On success the path has that anchor and endpoint in its type.
 * Returns the first root, anchor, endpoint or name failure, in that order.
 * Two leading slashes are refused because POSIX permits special meaning
 * there.
 * @see POSIX.1-2024, Base Definitions, sections 3.146 and 4.16
 * https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/
 */
export const safeParse =
  /* @__PURE__ */ safeReader<"posix">(readPath, posixPath)

/**
 * Reads exactly the text that `posix.render` writes, keeping the requested
 * anchor and endpoint in the path type. See `safeParse` for the full rules.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParse` and whose message lists only the failure codes.
 */
export const parse = /* @__PURE__ */ throwingReader<"posix">(safeParse)

/**
 * Reads a path after joining repeated separators after a name or dot,
 * removing one initial `./` if something follows it, and adding a missing
 * directory separator. It then applies `safeParse` to the result, preserving
 * the requested anchor and endpoint in the type of a successful path.
 * It still refuses `..`, a dot between names, a separator after a file,
 * two separators at the start, and empty text.
 */
export const safeParseLenient =
  /* @__PURE__ */ safeReader<"posix">(readLenient, posixPath)

/**
 * Reads POSIX text with the extra spellings accepted by `safeParseLenient`,
 * keeping the requested anchor and endpoint in the path type.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParseLenient` and whose message lists only the failure codes.
 */
export const parseLenient =
  /* @__PURE__ */ throwingReader<"posix">(safeParseLenient)
