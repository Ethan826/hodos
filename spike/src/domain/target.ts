/**
 * `"posix"` is for POSIX file paths, with `/` as the absolute root.
 * `"win32"` is for Windows file paths, with a drive or share as the root.
 * `"url"` is for the path part of a URL.
 * `"native"` is for paths built with `NativePaths`. Its names follow the
 * Windows rules so they are valid on both systems, and its absolute root
 * can be `/`, a drive or a share. The program supplies the implementation.
 * Hodos never checks which system it is running on.
 */
export type Target = NativeTarget | "url" | "native";

/**
 * The two concrete file path targets, `"posix"` and `"win32"` only.
 */
export type NativeTarget = "posix" | "win32";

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
 * The endpoint describes how a path ends. For `"posix"`, `"win32"` and
 * `"native"` it is `dir` or `file`. For `"url"` it is `trailingSlash` or
 * `noTrailingSlash`.
 */
export type Endpoint<T extends Target> = DirectoryEndpoint<T> | FileEndpoint<T>;
