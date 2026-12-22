import type { AnyPath } from "../domain/path.ts"
import { anchorOf, endpointOf, segmentsOf } from "../domain/path.ts"
import { textOf } from "../domain/segment.ts"
import { emptyDirectory, separator } from "./posix-syntax.ts"

/** The word outside a separator that starts or ends a path. */
const outside = [""]

/**
 * Writes a path as POSIX text. A directory ends in one separator and a file
 * in none, so `parse` reads back the same path. It cannot fail.
 */
export const render = (path: AnyPath<"posix">): string => {
  const names = segmentsOf(path).map(textOf)
  const before = anchorOf(path) === "abs" ? outside : []
  const after = endpointOf(path) === "dir" ? outside : []
  const text = [...before, ...names, ...after].join(separator)
  return text === "" ? emptyDirectory : text
}
