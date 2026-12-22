import type { InvalidPath } from "../domain/invalid-path.ts"
import { invalidRoot } from "../domain/invalid-path.ts"
import { segment } from "../domain/posix.ts"
import type { Result } from "../domain/result.ts"
import { fail, succeed } from "../domain/result.ts"
import { relativeStart, singleRoot } from "../domain/start.ts"
import type { Located, Reader } from "./parse.ts"
import { parseWith } from "./parse.ts"
import { spelling } from "./posix-syntax.ts"

/** The target that this module reads. */
type Posix = "posix"

/** The first root fault or an admitted start and its remaining text. */
type Location = Result<Located<Posix>, InvalidPath<Posix>>

/** The two initial separators with reserved meaning in POSIX. */
const reservedRoot = "//"

/**
 * Reads exactly the canonical POSIX texts that `posix.render` writes.
 * The caller states the anchor and endpoint and receives a path of that
 * type on success, or the first root, anchor, endpoint or name failure.
 */
export const parse: Reader<Posix> = (anchor, endpoint, text) =>
  parseWith<Posix>({ spelling, segment, locate })(anchor, endpoint, text)

/** Two initial separators are reserved by POSIX (P03 ruling 8). */
const locate = (text: string): Location => {
  if (text.startsWith(reservedRoot)) return fail(invalidRoot())
  return text.startsWith(spelling.separator)
    ? locateAbsolute(text) : locateRelative(text)
}

/** The single POSIX root and the text past its separator. */
const locateAbsolute = (text: string): Location =>
  succeed({ start: singleRoot("posix"), rest: text.slice(1) })

/** A relative POSIX text has no root prefix to remove. */
const locateRelative = (text: string): Location =>
  succeed({ start: relativeStart("posix"), rest: text })
