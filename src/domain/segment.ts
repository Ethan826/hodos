import type { InvalidSegment } from "./invalid-segment.ts"
import { pipe } from "./flow.ts"
import type { Result } from "./result.ts"
import { flip, fromOption } from "./result.ts"
import { firstFault } from "./segment-rules.ts"
import type { Rule } from "./segment-rules.ts"
import type { Target } from "./target.ts"

/**
 * One valid name in a path of the target `T`. Only {@link admit} makes one.
 *
 * `in out` requires an exact target type in either direction, so a
 * `Segment<"win32">` cannot be used as `Segment<Target>`. This also prevents
 * mixing a Windows name and a URL name in `ReadonlyArray<Segment<Target>>`,
 * preserving the name rules of the target when building a path.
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
 * Admits a name by checking text against a target's rules. A valid name
 * keeps its text exactly, including letter case and Unicode form.
 */
export const admit =
  <T extends Target>(
    target: T,
    refusedCharacter: RegExp,
    extraRules: ReadonlyArray<Rule<NoInfer<T>>> = commonOnly,
  ) =>
  (text: string): Result<Segment<T>, InvalidSegment<T>> => {
    const name = () => seal(target, text)
    return pipe(text, firstFault<T>(refusedCharacter, extraRules),
      fromOption(name), flip)
  }

/**
 * Converts a checked Windows name to POSIX, whose name rules it also meets.
 */
export const toPosix = (name: Segment<"win32">): Segment<"posix"> =>
  seal("posix", textOf(name))

/** The exact text of a name. */
export const textOf = <T extends Target>({
  [contents]: { text },
}: Segment<T>): string => text

/**
 * Seals a checked name by freezing its data behind a private symbol. This
 * preserves the checks when callers use the name to construct paths.
 */
const seal = <T extends Target>(target: T, text: string): Segment<T> =>
  Object.freeze({ [contents]: Object.freeze({ target, text }) })
