/** The canonical Windows separator. */
export const separator = "\\"

/** The alternate separator Windows accepts in lenient text (ruling 10). */
export const alternateSeparator = "/"

/** Two initial backslashes introduce a share root (ruling 2). */
export const sharePrefix = "\\\\"

/** Regex source for a drive letter followed by a colon (rulings 2 and 10). */
export const drivePrefix = "[A-Za-z]:"

/** The spelling of the relative directory with no names. */
export const emptyDirectory = ".\\"

/** The spelling supplied to the shared reader and writer. */
export const spelling = { separator, emptyDirectory }
