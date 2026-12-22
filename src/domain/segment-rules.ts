import type { DotName, InvalidSegment } from "./invalid-segment.ts"
import {
  dotSegment,
  emptySegment,
  forbiddenCharacter,
  unpairedSurrogate,
} from "./invalid-segment.ts"
import { flow } from "./flow.ts"
import type { Option } from "./option.ts"
import type { Target } from "./target.ts"
import {
  firstSomeOf,
  fromNullishOr,
  liftPredicate,
  map,
} from "./option.ts"

/** Looks for one kind of fault in a text. */
export type Rule<T extends Target> = (text: string) => Option<InvalidSegment<T>>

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

/** POSIX refuses its separator and NUL, which ends a path in C. */
export const posixRefusedCharacter = /[/\0]/u

/**
 * A URL also refuses backslash and ASCII controls. It accepts U+0080 to
 * U+009F, so `\p{Cc}` alone would refuse too much.
 */
export const urlRefusedCharacter = /[/\\]|(?=\p{ASCII})\p{Cc}/u

/** The fault of the first rule of a target that a text breaks. */
export const firstFault =
  <T extends Target>(
    refusedCharacter: RegExp,
    extraRules: ReadonlyArray<Rule<T>>,
  ) =>
  (text: string): Option<InvalidSegment<T>> => {
    const faultIn = (rule: Rule<T>) => rule(text)
    const rules = [...rulesOf(refusedCharacter), ...extraRules]
    return firstSomeOf(rules.map(faultIn))
  }

/** Refuses a pattern and reports where it first matches. */
export const refuseMatch = <T extends Target>(
  pattern: RegExp,
  faultAt: (index: number) => InvalidSegment<T>,
): Rule<T> => flow(firstMatch(pattern), map(flow(indexOf, faultAt)))

/** A target's common rules in the order their faults are reported. */
const rulesOf = (refusedCharacter: RegExp): ReadonlyArray<Rule<never>> => [
  refuseEmpty,
  refuseDots,
  refuseMatch<never>(loneSurrogate, unpairedSurrogate),
  refuseMatch<never>(refusedCharacter, forbiddenCharacter),
]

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
const emptyFault = (): InvalidSegment<never> => emptySegment

/** Refuses a text with no characters. */
const refuseEmpty: Rule<never> =
  /* @__PURE__ */ flow(liftPredicate(isEmpty), map(emptyFault))

/** Refuses the names of a directory itself and of its parent. */
const refuseDots: Rule<never> =
  /* @__PURE__ */ flow(liftPredicate(isDotName), map(dotSegment))
