import type { AnyPath } from "../domain/path.ts"
import type { Spelling } from "./render.ts"
import { renderWith } from "./render.ts"

/** How Windows paths are written. */
export const spelling: Spelling = { separator: "\\", emptyDirectory: ".\\" }

/**
 * Writes a path as Windows text, with backslashes. A directory ends in one
 * separator and a file in none, so `parse` reads back the same path. It
 * cannot fail.
 */
export const render: (path: AnyPath<"win32">) => string =
  /* @__PURE__ */ renderWith(spelling)
