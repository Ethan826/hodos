import { flow } from "../domain/flow.ts"
import type { Reader } from "./parse.ts"
import { parse } from "./posix-parse.ts"
import { spelling } from "./posix-render.ts"
import { closeDirectory } from "./respell.ts"

/** Separators beyond the first after a name. Two at the start do not match. */
const repeatedSeparators = /(?<=[^/])\/{2,}/gu

/** One `./` with something after it. */
const leadingDot = /^\.\/(?=[^])/u

/** The end of a text that has characters and no separator there. */
const openEnd = /(?<=[^/])$/u

/**
 * Reads the text of a path as `parse` does, and also accepts repeated
 * separators between names, one `./` at the start, and a directory with no
 * separator at the end. It still refuses `..`, a dot between names, a
 * separator after a file, two separators at the start, and an empty text.
 */
export const parseLenient: Reader<"posix"> = (anchor, endpoint, text) =>
  parse(anchor, endpoint, close(endpoint)(respell(text)))

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, spelling.separator)

/** Removes one `./` from the start. */
const dropLeadingDot = (text: string): string => text.replace(leadingDot, "")

/** Rewrites the accepted spellings, but for the end, as `render` does. */
const respell = /* @__PURE__ */ flow(joinSeparators, dropLeadingDot)

/** Ends a directory in a separator, and leaves a file alone. */
const close = /* @__PURE__ */ closeDirectory(openEnd, spelling.separator)
