import type { AnyPath } from "../domain/path.ts"
import { anchorOf, endpointOf, segmentsOf } from "../domain/path.ts"
import { textOf } from "../domain/segment.ts"
import {
  emptyDirectory, emptyNames, emptyText, separator,
} from "./posix-syntax.ts"

/** The word outside a separator that starts or ends a path. */
const outside = [emptyText]

/**
 * Writes a path as POSIX text. A directory ends in one separator and a file
 * in none, so `parse` reads back the same path. The rendered text must fit
 * in a JavaScript string (P03 input domain, F5).
 */
export const render = (path: AnyPath<"posix">): string => {
  const names = segmentsOf(path).map(textOf)
  const before = anchorOf(path) === "abs" ? outside : emptyNames
  const after = endpointOf(path) === "dir" ? outside : emptyNames
  const text = [...before, ...names, ...after].join(separator)
  return text === emptyText ? emptyDirectory : text
}
