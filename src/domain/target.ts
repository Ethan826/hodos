/** A kind of path, with its own rules for names. */
export type Target = "posix" | "win32" | "url"

/** A kind of path that names files on a computer. */
export type NativeTarget = Exclude<Target, "url">

/** Whether a path starts at the root or at some other directory. */
export type Anchor = "abs" | "rel"

/** The end of a path that names a directory, so more can be appended. */
export type DirectoryEndpoint<T extends Target> = T extends "url"
  ? "trailingSlash"
  : "dir"

/** The end of a path that names a file, so nothing can be appended. */
export type FileEndpoint<T extends Target> = T extends "url"
  ? "noTrailingSlash"
  : "file"

/** Either end of a path. */
export type Endpoint<T extends Target> = DirectoryEndpoint<T> | FileEndpoint<T>
