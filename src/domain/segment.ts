import type { InvalidSegment } from "./invalid-segment.ts"
import type { Result } from "./result.ts"
import { flip, fromOption } from "./result.ts"
import { firstFault } from "./segment-rules.ts"
import type { Rule } from "./segment-rules.ts"
import type { Target } from "./target.ts"

/**
 * One valid name in a path of the target `T`. Only {@link admit} makes one.
 * `in out` keeps a name of one target from passing as a name of another.
 */
export interface Segment<in out T extends Target> {
  readonly [contents]: { readonly target: T; readonly text: string }
}

/**
 * The key that a name's data sits behind. It is not exported, so no other
 * module can build a name or change what one holds.
 */
const contents: unique symbol = Symbol("hodos/Segment")

/** The additional rules for a target with only common faults. */
const commonOnly: ReadonlyArray<Rule<never>> = []

/**
 * Checks a text against a target's rules. A valid name keeps its text
 * exactly: nothing is trimmed, decoded or normalized.
 */
export const admit =
  <T extends Target>(
    target: T,
    refusedCharacter: RegExp,
    extraRules: ReadonlyArray<Rule<NoInfer<T>>> = commonOnly,
  ) =>
  (text: string): Result<Segment<T>, InvalidSegment<T>> => {
    const name = () => seal(target, text)
    const fault = firstFault<T>(refusedCharacter, extraRules)(text)
    return flip(fromOption(name)(fault))
  }

/** Converts admitted Windows names to POSIX by the subset in ruling 9. */
export const toPosix = (name: Segment<"win32">): Segment<"posix"> =>
  seal("posix", textOf(name))

/** The exact text of a name. */
export const textOf = <T extends Target>({
  [contents]: { text },
}: Segment<T>): string => text

/** Makes a name from a text that has passed the rules, and freezes it. */
const seal = <T extends Target>(target: T, text: string): Segment<T> =>
  Object.freeze({ [contents]: Object.freeze({ target, text }) })
