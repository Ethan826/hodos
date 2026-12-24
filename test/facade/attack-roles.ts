import * as hodos from "../../src/facade/index.ts";

/** The kind of text a public function reads, if it reads any. */
type Role = "name" | "path" | "share" | "extension" | "no text";

/** What each function of a target does with text. */
type Roles<Module> = Readonly<Record<keyof Module, Role>>;

/** The readers and constructors shared by every target. */
const common = {
  segment: "name",
  directoryFrom: "name",
  parse: "path",
  parseLenient: "path",
  safeSegment: "name",
  safeDirectoryFrom: "name",
  safeParse: "path",
  safeParseLenient: "path",
  directory: "no text",
  empty: "no text",
  file: "no text",
  extension: "extension",
  safeExtension: "extension",
  withExtension: "no text",
} as const;

const concrete = {
  ...common,
  render: "no text",
  uploadSegment: "name",
  safeUploadSegment: "name",
} as const;

const native = {
  ...common,
  uploadSegment: "name",
  safeUploadSegment: "name",
  safeRender: "no text",
  rootOf: "no text",
} as const;

/**
 * The kind of text of every public function. A function that is added to
 * the library must be added here, and one that reads text must also run in
 * one of the readers above. `drive` takes one of 26 letters by its type.
 */
export const roles: Readonly<{
  posix: Roles<typeof hodos.posix>;
  win32: Roles<typeof hodos.win32>;
  url: Roles<typeof hodos.url>;
  posixPaths: Roles<typeof hodos.posixPaths>;
  win32Paths: Roles<typeof hodos.win32Paths>;
  top: Roles<
    Omit<typeof hodos, "posix" | "win32" | "url" | "posixPaths" | "win32Paths">
  >;
}> = {
  posix: { ...concrete, root: "no text", fromWin32: "no text" },
  win32: {
    ...concrete,
    drive: "no text",
    share: "share",
    safeShare: "share",
    rootOf: "no text",
  },
  url: { ...concrete, root: "no text" },
  posixPaths: native,
  win32Paths: native,
  top: {
    anchorOf: "no text",
    endpointOf: "no text",
    equals: "no text",
    segmentsOf: "no text",
    targetOf: "no text",
    textOf: "no text",
    append: "no text",
  },
};

const { posix, win32, url, posixPaths, win32Paths, ...top } = hodos;

/** The names that the library exports now, for comparison with roles. */
export const exported = {
  posix: Object.keys(posix),
  win32: Object.keys(win32),
  url: Object.keys(url),
  posixPaths: Object.keys(posixPaths),
  win32Paths: Object.keys(win32Paths),
  top: Object.keys(top),
};
