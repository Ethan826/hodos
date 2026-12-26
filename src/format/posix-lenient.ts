import { flow } from "../domain/flow.ts";
import type { Endpoint } from "../domain/target.ts";
import type { Reader } from "./parse.ts";
import { lenientWith } from "./parse.ts";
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

/** Applies the three respellings before strict reading. */
export const respell = (
  endpoint: Endpoint<"posix">,
): ((text: string) => string) =>
  flow(flow(joinSeparators, dropLeadingDot), close(endpoint));

/**
 * Reads a path after joining repeated separators after a name or dot,
 * removing one initial `./` if something follows it, and adding a missing
 * directory separator. It then applies `parse` to the result, preserving the
 * requested anchor and endpoint in the type of a successful path.
 * It still refuses `..`, a dot between names, a separator after a file,
 * two separators at the start, and an empty text.
 */
export const parseLenient: Reader<"posix"> = /* @__PURE__ */ lenientWith(
  parse,
  respell,
);

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, separator);

/** Removes one `./` from the start. */
const dropLeadingDot = (text: string): string =>
  text.replace(leadingDot, emptyText);
