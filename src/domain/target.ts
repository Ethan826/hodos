/** A kind of path, with its own rules for names. */
export type Target = "posix" | "win32" | "url";

/**
 * A native target names files on a computer (POSIX or Windows).
 */
export type NativeTarget = Exclude<Target, "url">;

/**
 * The anchor describes where a path starts. An absolute path (`abs`)
 * starts at a root (`/a`), and a relative path (`rel`) starts at a supplied
 * directory (`a`).
 */
export type Anchor = "abs" | "rel";

/** The end of a path that names a directory, so more can be appended. */
export type DirectoryEndpoint<T extends Target> = T extends "url"
  ? "trailingSlash"
  : "dir";

/** The end of a path that names a file, so nothing can be appended. */
export type FileEndpoint<T extends Target> = T extends "url"
  ? "noTrailingSlash"
  : "file";

/**
 * The endpoint describes how a path ends. For native paths this is `dir`
 * or `file`, and for URLs it is `trailingSlash` or `noTrailingSlash`.
 */
export type Endpoint<T extends Target> = DirectoryEndpoint<T> | FileEndpoint<T>;
