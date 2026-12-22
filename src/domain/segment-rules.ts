import type { DotName, InvalidSegment } from "./invalid-segment.ts"
import {
  dotSegment,
  emptySegment,
  forbiddenCharacter,
  unpairedSurrogate,
} from "./invalid-segment.ts"
import type { Target } from "./target.ts"

/** Finds one kind of fault in a text, or `undefined` if it has none. */
type Rule = (text: string) => InvalidSegment | undefined

const emptyText = ""
const thisDirectory: DotName = "."
const parentDirectory: DotName = ".."

/**
 * Half of a surrogate pair standing alone. The `u` flag reads a complete
 * pair as one character, so an emoji does not match.
 */
const loneSurrogate = /\p{Surrogate}/u

/**
 * The characters that each target refuses in a name.
 *
 * - POSIX refuses its separator and NUL, which ends a path in C.
 * - A URL also refuses the backslash, which URL parsers read as a
 *   separator, and the ASCII control characters. It accepts U+0080 to
 *   U+009F, so `\p{Cc}` alone would refuse too much.
 */
const refusedCharacter: Readonly<Record<Target, RegExp>> = {
  posix: /[/\0]/u,
  url: /[/\\]|(?=\p{ASCII})\p{Cc}/u,
}

/** The first rule of a target that a text breaks, if it breaks one. */
export const firstFault = (
  target: Target,
  text: string,
): InvalidSegment | undefined => {
  const faultIn = (rule: Rule) => rule(text)
  return rulesOf(target).map(faultIn).find(isFault)
}

/** A target's rules, in the order their faults are reported. */
const rulesOf = (target: Target): ReadonlyArray<Rule> => [
  refuseEmpty,
  refuseDots,
  refuseMatch(loneSurrogate, unpairedSurrogate),
  refuseMatch(refusedCharacter[target], forbiddenCharacter),
]

const refuseEmpty: Rule = (text) =>
  text === emptyText ? emptySegment : undefined

const refuseDots: Rule = (text) =>
  isDotName(text) ? dotSegment(text) : undefined

/** A rule that refuses a pattern and reports where it first matches. */
const refuseMatch =
  (pattern: RegExp, faultAt: (index: number) => InvalidSegment): Rule =>
  (text) => {
    const index = pattern.exec(text)?.index
    return index === undefined ? undefined : faultAt(index)
  }

const isDotName = (text: string): text is DotName =>
  text === thisDirectory || text === parentDirectory

const isFault = (
  found: InvalidSegment | undefined,
): found is InvalidSegment => found !== undefined
