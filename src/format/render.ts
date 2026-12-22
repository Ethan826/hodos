import type { AnyPath } from "../domain/path.ts"
import { endpointOf, rootOf, segmentsOf } from "../domain/path.ts"
import { textOf } from "../domain/segment.ts"
import type { NativeTarget } from "../domain/target.ts"

/** How a target writes its paths. */
export interface Spelling {
  /** What stands between two names. */
  readonly separator: string
  /** The relative directory with no names. */
  readonly emptyDirectory: string
}

/** The word after the separator that ends a directory. */
const afterDirectory = [""]

/** Makes the `render` of a target. */
export const renderWith =
  <T extends NativeTarget>({ separator, emptyDirectory }: Spelling) =>
  (path: AnyPath<T>): string => {
    const names = segmentsOf(path).map(textOf)
    const end = endpointOf(path) === "dir" ? afterDirectory : []
    const text = [...rootOf(path), ...names, ...end].join(separator)
    return text === "" ? emptyDirectory : text
  }
