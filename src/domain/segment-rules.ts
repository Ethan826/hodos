import type { DotName, InvalidSegment } from "./invalid-segment.ts"
import {
  dotSegment,
  emptySegment,
  forbiddenCharacter,
  unpairedSurrogate,
} from "./invalid-segment.ts"
import { flow } from "./flow.ts"
import type { Option } from "./option.ts"
import {
  firstSomeOf,
  fromNullishOr,
  liftPredicate,
  map,
} from "./option.ts"
import type { Target } from "./target.ts"

/** Looks for one kind of fault in a text. */
type Rule = (text: string) => Option<InvalidSegment>

/** The text with no characters. */
const emptyText = ""

/** The name that means the directory itself. */
const thisDirectory: DotName = "."

/** The name that means the directory above. */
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

/** The fault of the first rule of a target that a text breaks. */
export const firstFault =
  (target: Target) =>
  (text: string): Option<InvalidSegment> => {
    const faultIn = (rule: Rule) => rule(text)
    return firstSomeOf(rulesOf(target).map(faultIn))
  }

/** A target's rules, in the order their faults are reported. */
const rulesOf = (target: Target): ReadonlyArray<Rule> => [
  refuseEmpty,
  refuseDots,
  refuseMatch(loneSurrogate, unpairedSurrogate),
  refuseMatch(refusedCharacter[target], forbiddenCharacter),
]

/** Refuses a pattern and reports where it first matches. */
const refuseMatch = (
  pattern: RegExp,
  faultAt: (index: number) => InvalidSegment,
): Rule => flow(firstMatch(pattern), map(flow(indexOf, faultAt)))

/** The first match of a pattern in a text, if there is one. */
const firstMatch =
  (pattern: RegExp) =>
  (text: string): Option<RegExpExecArray> => fromNullishOr(pattern.exec(text))

/** Where a match starts. */
const indexOf = ({ index }: RegExpExecArray): number => index

/** Whether a text has no characters. */
const isEmpty = (text: string): text is typeof emptyText => text === emptyText

/** Whether a text means a directory itself or its parent. */
const isDotName = (text: string): text is DotName =>
  text === thisDirectory || text === parentDirectory

/** The fault of every text that has no characters. */
const emptyFault = (): InvalidSegment => emptySegment

/** Refuses a text with no characters. */
const refuseEmpty: Rule =
  /* @__PURE__ */ flow(liftPredicate(isEmpty), map(emptyFault))

/** Refuses the names of a directory itself and of its parent. */
const refuseDots: Rule =
  /* @__PURE__ */ flow(liftPredicate(isDotName), map(dotSegment))
