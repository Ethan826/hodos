/** What one call reported and what the whole directory listing returned. */
export interface Expected {
  readonly outcome: string;
  readonly listing: ReadonlyArray<{
    readonly name: string;
    readonly kind: "file" | "directory";
  }>;
}

/** Four observations in the order .NET file, Node file, .NET dir, Node dir. */
type Observations = readonly [Expected, Expected, Expected, Expected];

/** A name and its four independently recorded observations. */
export interface RefusalRow {
  readonly name: string;
  readonly observations: Observations;
  /** The trial listed .NET creations through Node, which loses lone halves. */
  readonly directDotnet?: readonly [Expected, Expected];
}

const nothing = (outcome: string): Expected => ({ outcome, listing: [] });
const file = (name: string): Expected => ({
  outcome: "created",
  listing: [{ name, kind: "file" }],
});
const directory = (name: string): Expected => ({
  outcome: "created",
  listing: [{ name, kind: "directory" }],
});
const createdNothing = nothing("created");
const missingDirectory = nothing("DirectoryNotFoundException");
const denied = nothing("UnauthorizedAccessException");
const io = nothing("IOException");
const missing = nothing("ENOENT");
const invalid = nothing("EINVAL");
const isDirectory = nothing("EISDIR");
const exists = nothing("EEXIST");

const rows = (names: ReadonlyArray<string>, observations: Observations) => {
  const row = (name: string) => ({ name, observations });
  return names.map(row);
};
const same = (name: string): RefusalRow => ({
  name,
  observations: [file(name), file(name), directory(name), directory(name)],
});
const trimmed = (name: string, shortened: string): RefusalRow => ({
  name,
  observations: [
    file(shortened),
    file(name),
    directory(shortened),
    directory(name),
  ],
});
const dots = (name: string): RefusalRow => ({
  name,
  observations: [missingDirectory, file(name), createdNothing, directory(name)],
});
const stream = (name: string, base: string): RefusalRow => ({
  name,
  observations: [file(base), file(base), io, invalid],
});
const indexStream = (name: string, base: string): RefusalRow => ({
  name,
  observations: [
    denied,
    { outcome: "EISDIR", listing: directory(base).listing },
    directory(base),
    directory(base),
  ],
});
const surrogate = (name: string, dotnet: string, node: string): RefusalRow => ({
  name,
  observations: [file(dotnet), file(node), directory(dotnet), directory(node)],
  // .NET receives UTF-16 directly. Check the literal units alongside the
  // trial's Node listing, whose decoder returned replacement characters.
  directDotnet: [file(name), directory(name)],
});
const invalidCharacters = [
  "C:",
  ":$i30:$bitmap",
  "a\nb",
  "a\u001b[2Jb",
  "a\bb",
  "a\r\nSet-Cookie: b",
  "sub\r",
  "a.php\n",
  "a|id",
  "a>b",
  'a"b',
  "*",
  "a?b",
  "a<<",
  "<img src=x onerror=alert(1)>",
  "a<b",
  "a|b",
  "a*b",
  "a\u0001b",
  "a\u0002b",
  "a\u0003b",
  "a\u0004b",
  "a\u0005b",
  "a\u0006b",
  "a\u0007b",
  "a\tb",
  "a\u000bb",
  "a\fb",
  "a\rb",
  "a\u000eb",
  "a\u000fb",
  "a\u0010b",
  "a\u0011b",
  "a\u0012b",
  "a\u0013b",
  "a\u0014b",
  "a\u0015b",
  "a\u0016b",
  "a\u0017b",
  "a\u0018b",
  "a\u0019b",
  "a\u001ab",
  "a\u001bb",
  "a\u001cb",
  "a\u001db",
  "a\u001eb",
  "a\u001fb",
];

/**
 * Trial 51379301809, 2026-12-23, on Windows 10.0.26100 and 10.0.26200.
 * Each name is written out in the evidence, including the excluded name.
 */
export const refusalRows: ReadonlyArray<RefusalRow> = [
  ...rows(["..", "."], [denied, isDirectory, createdNothing, exists]),
  ...rows(
    ["../x", "..\\x", "a\\..\\..\\b"],
    [createdNothing, createdNothing, createdNothing, createdNothing],
  ),
  ...["...", "....", ".. ", ". ."].map(dots),
  ...rows([""], [missingDirectory, isDirectory, createdNothing, exists]),
  trimmed("a.php.", "a.php"),
  trimmed("a.php ", "a.php"),
  trimmed("a.php. . ", "a.php"),
  trimmed("static..", "static"),
  ...rows(
    ["a.php\0.png", "..\0", "a\0b"],
    [
      nothing("ArgumentException"),
      nothing("ERR_INVALID_ARG_VALUE"),
      nothing("ArgumentException"),
      nothing("ERR_INVALID_ARG_VALUE"),
    ],
  ),
  surrogate("a\ud800", "a\ufffd\ufffd\ufffd", "a\ufffd"),
  surrogate("\udc00a", "\ufffd\ufffd\ufffda", "\ufffda"),
  ...rows(invalidCharacters, [io, missing, io, invalid]),
  stream("C:x", "C"),
  {
    name: "NUL",
    observations: [
      createdNothing,
      file("NUL"),
      missingDirectory,
      directory("NUL"),
    ],
  },
  ...[
    "nul.txt",
    "NUL .txt",
    "CON",
    "CONIN$",
    "conout$",
    "PRN",
    "aux.h",
    "COM1",
    "COM\u00b9",
    "lpt9.log",
    "NUL.txt",
    "LPT\u00b2",
    "CONOUT$",
  ].map(same),
  {
    name: "NUL:",
    observations: [createdNothing, missing, missingDirectory, invalid],
  },
  stream("a.txt:b", "a.txt"),
  stream("a.php::$DATA", "a.php"),
  indexStream(".git::$INDEX_ALLOCATION", ".git"),
  indexStream("admin:$I30:$INDEX_ALLOCATION", "admin"),
  stream("javascript:alert(1)", "javascript"),
  trimmed("a.", "a"),
  trimmed("a ", "a"),
  stream("a:b", "a"),
  ...rows(
    ["a/b", "a\\b"],
    [missingDirectory, missing, directory("a"), missing],
  ),
];
