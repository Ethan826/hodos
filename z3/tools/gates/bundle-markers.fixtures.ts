/** Common name admission markers. */
export const faults = [
  "EmptySegment",
  "ForbiddenCharacter",
  "UnpairedSurrogate",
];
/** Native and URL endpoint vocabulary markers. */
export const endpoints = [
  '"dir"',
  '"file"',
  '"trailingSlash"',
  '"noTrailingSlash"',
];
/** The opaque path representation marker. */
export const paths = ["hodos/Path"];
/** The sealed starting location marker. */
export const start = "hodos/Start";
/** Windows name admission markers. */
export const windowsRules = ["CONIN", "TrailingDotOrSpace", "ReservedName"];
/** Windows share admission markers. */
export const shareRules = [
  "InvalidServer",
  "InvalidShareName",
  "[pP][iI][pP][eE]",
];
/** Native reader error markers. */
export const readerFaults = ["InvalidRoot", "WrongAnchor", "WrongEndpoint"];
/** The POSIX forbidden character pattern. */
export const posixRule = "[/\\0]";
/** The URL ASCII admission marker. */
export const urlRule = "\\p{ASCII}";
/** The URL forbidden character pattern. */
export const urlSpecific = "[/\\\\]|(?=\\p{ASCII})";
/** Literal spellings as emitted by the Bun bundle, including quotes. */
export const posixEmptyDirectory = JSON.stringify("./");
/** Both spelling literals are needed by the POSIX reader and writer. */
export const posixSpelling = [JSON.stringify("/"), posixEmptyDirectory];
/** Both spelling literals are needed by the Windows reader and writer. */
export const windowsSpelling = [JSON.stringify("\\"), JSON.stringify(".\\")];
/** Functions that do not read or write native text need neither spelling. */
export const nativeSpellings = [...posixSpelling, ...windowsSpelling];
/** URL format markers, each controlled by a URL member bundle. */
export const urlReading = ["decodeURIComponent", "InvalidEncoding"];
export const urlLeniency = ["urlLeadingDot", "colonInFirstName", "lenientRaw"];
export const urlText = ["encodeURIComponent", ...urlReading, ...urlLeniency];
/** Admission markers for every target. */
export const allRules = [
  ...faults,
  posixRule,
  urlRule,
  ...windowsRules,
  ...shareRules,
];
/** Windows root reader markers. */
export const rootReaders = ["drivePrefix", "shareThenRest", "isDriveLetter"];
/** Windows root construction and reading markers. */
export const windowsRoots = ["driveStart", "shareStart", ...rootReaders];
/** All root construction and reading markers. */
export const rootConstructors = ["singleRoot", ...windowsRoots];
/** Rules excluded from a rendering or representation-only bundle. */
export const unrelated = [...allRules, ...readerFaults, ...rootConstructors];
/** All format and admission markers excluded from a general operation. */
export const withoutText = [...unrelated, ...nativeSpellings];
/** Operations that also need no function composition helper. */
export const withoutTextOrPipe = [...withoutText, "function pipe"];
