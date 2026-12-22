import type { AnyPath } from "../domain/path.ts"
import type { Spelling } from "./render.ts"
import { renderWith } from "./render.ts"

/** How POSIX paths are written. */
export const spelling: Spelling = { separator: "/", emptyDirectory: "./" }

/**
 * Writes a path as POSIX text. A directory ends in one separator and a file
 * in none, so `parse` reads back the same path. It cannot fail.
 */
export const render: (path: AnyPath<"posix">) => string =
  /* @__PURE__ */ renderWith(spelling)
