import { vocabulary } from "../domain/posix.ts";

/** What stands between two names, and what an absolute path starts with. */
export const separator = "/";

/** The spelling of the relative directory with no names. */
export const emptyDirectory = "./";

/** The text with no UTF-16 units. */
export { emptyText } from "./render.ts";

/** The spelling of a POSIX path. */
export const spelling = { ...vocabulary, separator, emptyDirectory };
