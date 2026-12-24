import { vocabulary } from "../domain/win32.ts";

/**
 * The backslash written between Windows names.
 */
export const separator = "\\";

/**
 * The slash that lenient reading replaces with a backslash.
 */
export const alternateSeparator = "/";

/**
 * Two initial backslashes introduce a server and share root.
 */
export const sharePrefix = "\\\\";

/**
 * Matches one ASCII letter in either case followed by a colon (`C:` or `c:`).
 */
export const drivePrefix = "[A-Za-z]:";

/** The spelling of the relative directory with no names. */
export const emptyDirectory = ".\\";

/** The spelling supplied to the shared reader and writer. */
export const spelling = { ...vocabulary, separator, emptyDirectory };
