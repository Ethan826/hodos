import type { AnyPath } from "../domain/path.ts"
import { endpointOf, rootOf, segmentsOf } from "../domain/path.ts"
import { textOf } from "../domain/segment.ts"
import type { NativeTarget } from "../domain/target.ts"

/** The spellings shared by a target's reader and writer. */
export interface Spelling {
  readonly separator: string
  readonly emptyDirectory: string
}

/** The identity of concatenating text. */
export const emptyText = ""

/** The identity of concatenating names. */
export const emptyNames: ReadonlyArray<string> = []

/** The word after the separator that ends a directory. */
const afterDirectory = [emptyText]

/** Makes the canonical renderer for a native target (ruling 12). */
export const renderWith =
  <T extends NativeTarget>({ separator, emptyDirectory }: Spelling) =>
  (path: AnyPath<T>): string => {
    const names = segmentsOf(path).map(textOf)
    const end = endpointOf(path) === "dir" ? afterDirectory : emptyNames
    const text = [...rootOf(path), ...names, ...end].join(separator)
    return text === emptyText ? emptyDirectory : text
  }
