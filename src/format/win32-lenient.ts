import { flow } from "../domain/flow.ts"
import type { Reader } from "./parse.ts"
import { closeDirectory } from "./respell.ts"
import { parse } from "./win32-parse.ts"
import { spelling } from "./win32-render.ts"

/** The separator that Windows also reads. */
const slashes = /\//gu

/** Separators beyond the first after a name. Those before a server stay. */
const repeatedSeparators = /(?<=[^\\])\\{2,}/gu

/**
 * One `.\` with something after it. It stays before a drive, because
 * dropping it from `.\C:\` would make a root of what is not one.
 */
const leadingDot = /^\.\\(?=[^])(?![A-Za-z]:)/u

/** The small letter of a drive that has its separator. */
const smallDrive = /^[a-z](?=:\\)/u

/**
 * The end of a text that has characters and no separator there. `C:` is left
 * alone, because it means the current directory of the drive and not `C:\`.
 */
const openEnd = /(?<=[^\\])(?<!^[A-Za-z]:)$/u

/**
 * Reads the text of a path as `parse` does, and also accepts `/` for a
 * backslash, a small drive letter, repeated separators between names, one
 * `.\` at the start, and a directory with no separator at the end.
 */
export const parseLenient: Reader<"win32"> = (anchor, endpoint, text) =>
  parse(anchor, endpoint, close(endpoint)(respell(text)))

/** Writes every separator as a backslash. */
const useBackslashes = (text: string): string =>
  text.replace(slashes, () => spelling.separator)

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, () => spelling.separator)

/** Removes one `.\` from the start. */
const dropLeadingDot = (text: string): string => text.replace(leadingDot, "")

/** Writes the letter of a drive as a capital. */
const raiseDrive = (text: string): string =>
  text.replace(smallDrive, toCapital)

/** The capital of a letter. */
const toCapital = (letter: string): string => letter.toUpperCase()

/** Rewrites the accepted spellings, but for the end, as `render` does. */
const respell = /* @__PURE__ */ flow(
  /* @__PURE__ */ flow(useBackslashes, joinSeparators),
  /* @__PURE__ */ flow(dropLeadingDot, raiseDrive),
)

/** Ends a directory in a separator, and leaves a file alone. */
const close = /* @__PURE__ */ closeDirectory(openEnd, spelling.separator)
