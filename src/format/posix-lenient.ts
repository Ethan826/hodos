import { flow, pipe } from "../domain/flow.ts";
import type { InvalidPath } from "./invalid-path.ts";
import type { Path } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import type { Anchor, Endpoint } from "../domain/target.ts";
import { parse } from "./posix-parse.ts";
import { emptyText, separator } from "./posix-syntax.ts";
import { closeDirectory } from "./respell.ts";

/**
 * Matches runs of at least two slashes after a character other than slash
 * (`a//b`). Two at the start do not match, preserving the root failure.
 */
const repeatedSeparators = /(?<=[^/])\/{2,}/gu;

/**
 * Matches one leading `./` with something after it (`./a`). The empty
 * relative directory `./` stays as it is.
 */
const leadingDot = /^\.\/(?=[^])/u;

/** The end of a text that has characters and no separator there. */
const openEnd = /(?<=[^/])$/u;

/** Ends a directory in a separator, and leaves a file alone. */
const close = /* @__PURE__ */ closeDirectory(openEnd, separator);

/**
 * Reads a path after joining repeated separators after a name or dot,
 * removing one initial `./` if something follows it, and adding a missing
 * directory separator. It then applies `parse` to the result, preserving the
 * requested anchor and endpoint in the type of a successful path.
 * It still refuses `..`, a dot between names, a separator after a file,
 * two separators at the start, and an empty text.
 */
export const parseLenient = <A extends Anchor, E extends Endpoint<"posix">>(
  anchor: A,
  endpoint: E,
  text: string,
): Result<Path<"posix", A, E>, InvalidPath<"posix">> =>
  parse(anchor, endpoint, pipe(text, respell(endpoint)));

/** Applies the three respellings before strict reading. */
export const respell = (
  endpoint: Endpoint<"posix">,
): ((text: string) => string) =>
  flow(flow(joinSeparators, dropLeadingDot), close(endpoint));

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, separator);

/** Removes one `./` from the start. */
const dropLeadingDot = (text: string): string =>
  text.replace(leadingDot, emptyText);
