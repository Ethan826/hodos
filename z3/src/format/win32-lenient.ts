import { flow } from "../domain/flow.ts";
import type { Reader } from "./parse.ts";
import { lenientWith } from "./parse.ts";
import type { Endpoint } from "../domain/target.ts";
import { closeDirectory } from "./respell.ts";
import { parse } from "./win32-parse.ts";
import { alternateSeparator, drivePrefix, spelling } from "./win32-syntax.ts";
import { emptyText } from "./render.ts";

/**
 * Matches runs of two or more backslashes after a character other than
 * backslash (`a\\b`). Initial backslashes stay as the share prefix.
 */
const repeatedSeparators = /(?<=[^\\])\\{2,}/gu;

/**
 * Matches one `.\` with something after it. It stays before a drive, because
 * dropping it from `.\C:\` would turn an invalid relative path into a root.
 * The empty relative directory `.\` stays as it is.
 */
const leadingDot = /* @__PURE__ */ new RegExp(
  String.raw`^\.\\(?=[^])(?!${drivePrefix})`,
  "u",
);

/**
 * Matches the lowercase drive letter in `c:\docs`. The letter in `c:docs`
 * stays lowercase because the path lacks the drive's root separator.
 */
const smallDrive = /* @__PURE__ */ new RegExp(
  String.raw`^(?=${drivePrefix}\\)[a-z]`,
  "u",
);

/**
 * The end of a text that has characters and no separator there. `C:` is left
 * alone, because it means the current directory of the drive and not `C:\`.
 */
const openEnd = /* @__PURE__ */ new RegExp(
  String.raw`(?<=[^\\])(?<!^${drivePrefix})$`,
  "u",
);

/** Ends a directory in a separator, and leaves a file alone. */
const close = /* @__PURE__ */ closeDirectory(openEnd, spelling.separator);

/** Applies Windows respellings to the start, names and end of the text. */
export const respell = (
  endpoint: Endpoint<"win32">,
): ((text: string) => string) => flow(respellStartAndNames, close(endpoint));

/**
 * Reads the text of a path as `parse` does, and also accepts `/` for a
 * backslash, a small drive letter before `:\`, repeated separators after
 * a character other than backslash, one `.\` before a nonempty text
 * without a drive prefix, and a directory with no separator at the end.
 * Empty text and bare drive prefixes remain invalid. Dot segments are
 * refused. On success the path
 * has the requested anchor and endpoint in its type.
 */
export const parseLenient: Reader<"win32"> = /* @__PURE__ */ lenientWith(
  parse,
  respell,
);

/** Writes every separator as a backslash. */
const useBackslashes = (text: string): string =>
  text.replaceAll(alternateSeparator, spelling.separator);

/** Leaves one separator where there were more. */
const joinSeparators = (text: string): string =>
  text.replace(repeatedSeparators, spelling.separator);

/** Removes one `.\` from the start. */
const dropLeadingDot = (text: string): string =>
  text.replace(leadingDot, emptyText);

/** Writes the letter of a drive as a capital. */
const raiseDrive = (text: string): string =>
  text.replace(smallDrive, toCapital);

/** The capital of a letter. */
const toCapital = (letter: string): string => letter.toUpperCase();

/** Rewrites the accepted spellings, but for the end, as `render` does. */
const respellStartAndNames = /* @__PURE__ */ flow(
  /* @__PURE__ */ flow(useBackslashes, joinSeparators),
  /* @__PURE__ */ flow(dropLeadingDot, raiseDrive),
);
