import { flow } from "../domain/flow.ts"
import type { InvalidPath } from "../domain/invalid-path.ts"
import type { Path } from "../domain/path.ts"
import type { Result } from "../domain/result.ts"
import type { Anchor, Endpoint } from "../domain/target.ts"
import { parse } from "./posix-parse.ts"
import { separator } from "./posix-syntax.ts"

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
export const parseLenient = <A extends Anchor, E extends Endpoint<"posix">>(
  anchor: A,
  endpoint: E,
  text: string,
): Result<Path<"posix", A, E>, InvalidPath<"posix">> =>
  parse(anchor, endpoint, respell(endpoint)(text))

/** Rewrites the accepted spellings as `render` would write them. */
const respell = (endpoint: Endpoint<"posix">): ((text: string) => string) =>
  flow(flow(joinSeparators, dropLeadingDot), closeEnd(endpoint))

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, separator)

/** Removes one `./` from the start. */
const dropLeadingDot = (text: string): string => text.replace(leadingDot, "")

/** Ends a directory in a separator, and leaves a file alone. */
const closeEnd =
  (endpoint: Endpoint<"posix">) =>
  (text: string): string =>
    endpoint === "dir" ? text.replace(openEnd, separator) : text
