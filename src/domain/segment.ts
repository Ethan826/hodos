import type { InvalidSegment } from "./invalid-segment.ts"
import type { Result } from "./result.ts"
import { flip, fromOption } from "./result.ts"
import type { Names } from "./segment-rules.ts"
import { firstFault } from "./segment-rules.ts"
import type { Target } from "./target.ts"

/**
 * The key that a name's data sits behind. It is not exported, so no other
 * module can build a name or change what one holds.
 */
const contents: unique symbol = Symbol("hodos/Segment")

/**
 * One valid name in a path of the target `T`. Only {@link admit} makes one.
 * `in out` keeps a name of one target from passing as a name of another.
 */
export interface Segment<in out T extends Target> {
  readonly [contents]: { readonly target: T; readonly text: string }
}

/**
 * Checks a text against a target's rules. A valid name keeps its text
 * exactly: nothing is trimmed, decoded or normalized.
 */
export const admit =
  <T extends Target>(names: Names<T>) =>
  (text: string): Result<Segment<T>, InvalidSegment<T>> => {
    const name = () => seal(names.target, text)
    return flip(fromOption(name)(firstFault(names)(text)))
  }

/**
 * The same name on POSIX. It cannot fail, because the rules for Windows
 * names refuse every text that the rules for POSIX names refuse.
 */
export const toPosix = (name: Segment<"win32">): Segment<"posix"> =>
  seal("posix", textOf(name))

/** The exact text of a name. */
export const textOf = <T extends Target>({
  [contents]: { text },
}: Segment<T>): string => text

/** Makes a name from a text that has passed the rules, and freezes it. */
const seal = <T extends Target>(target: T, text: string): Segment<T> =>
  Object.freeze({ [contents]: Object.freeze({ target, text }) })
