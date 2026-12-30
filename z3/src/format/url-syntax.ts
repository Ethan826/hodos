import { vocabulary } from "../domain/url.ts";

/** The URL pathname separator and absolute root. */
export const separator = "/";

/** The relative directory with no names. */
export const emptyDirectory = "./";

/** The spelling of a canonical URL pathname. */
export const spelling = { ...vocabulary, separator, emptyDirectory };
