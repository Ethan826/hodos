import type { DotName, InvalidSegment } from "./invalid-segment.ts";
import {
  dotSegment,
  emptySegment,
  forbiddenCharacter,
  unpairedSurrogate,
} from "./invalid-segment.ts";
import { apply, flow } from "./flow.ts";
import type { Option } from "./option.ts";
import type { Target } from "./target.ts";
import { firstSomeOf, fromNullishOr, liftPredicate, map } from "./option.ts";

/** Looks for one kind of fault in a text. */
export type Rule<T extends Target> = (
  text: string,
) => Option<InvalidSegment<T>>;

/** The text with no characters. */
const emptyText = "";

/** The name that means the directory itself. */
const thisDirectory: DotName = ".";

/** The name that means the directory above. */
const parentDirectory: DotName = "..";

/**
 * JavaScript stores characters above U+FFFF in two UTF-16 units (the units
 * counted by `string.length`). The two units together are a surrogate pair.
 * This pattern finds either half standing alone (`"\uD800"`). The `u` flag
 * reads a complete pair as one character, so an emoji passes.
 */
const loneSurrogate = /\p{Surrogate}/u;

/**
 * Matches slash and NUL (U+0000), the only characters POSIX refuses in
 * filenames. See POSIX.1-2024 Base Definitions, section 3.146.
 */
export const posixRefusedCharacter = /[/\0]/u;

/**
 * URL names refuse slash, backslash and U+0000–U+001F and U+007F.
 * U+0080 to U+009F are allowed, so the pattern limits the control
 * character class to ASCII.
 */
export const urlRefusedCharacter = /[/\\]|(?=\p{ASCII})\p{Cc}/u;

/** The fault of the first rule of a target that a text breaks. */
export const firstFault =
  <T extends Target>(
    refusedCharacter: RegExp,
    extraRules: ReadonlyArray<Rule<T>>,
  ) =>
  (text: string): Option<InvalidSegment<T>> => {
    const rules = [...rulesOf(refusedCharacter), ...extraRules];
    return firstSomeOf(rules.map(apply(text)));
  };

/** Refuses a pattern and reports where it first matches. */
export const refuseMatch = <Fault>(
  pattern: RegExp,
  faultAt: (index: number) => Fault,
): ((text: string) => Option<Fault>) =>
  flow(firstMatch(pattern), map(flow(indexOf, faultAt)));

/**
 * Reports empty, dot, unpaired surrogate, then forbidden character faults.
 */
const rulesOf = (refusedCharacter: RegExp): ReadonlyArray<Rule<never>> => [
  refuseEmpty,
  refuseDots,
  refuseMatch(loneSurrogate, unpairedSurrogate),
  refuseMatch(refusedCharacter, forbiddenCharacter),
];

/**
 * Whether a text has half of a surrogate pair without the other half.
 * JavaScript stores a character above U+FFFF, such as an emoji, in two
 * UTF-16 units, which are such a pair. `"\uD800"` alone is half of one, and
 * half of one cannot be encoded in a URL.
 */
export const hasLoneSurrogate = (text: string): boolean =>
  loneSurrogate.test(text);

/** The first match of a pattern in a text, if there is one. */
const firstMatch =
  (pattern: RegExp) =>
  (text: string): Option<RegExpExecArray> =>
    fromNullishOr(pattern.exec(text));

/** Where a match starts. */
const indexOf = ({ index }: RegExpExecArray): number => index;

/** Whether a text has no characters. */
const isEmpty = (text: string): text is typeof emptyText => text === emptyText;

/** Whether a text means a directory itself or its parent. */
const isDotName = (text: string): text is DotName =>
  text === thisDirectory || text === parentDirectory;

/** The fault of every text that has no characters. */
const emptyFault = (): InvalidSegment<never> => emptySegment;

/** Refuses a text with no characters. */
const refuseEmpty: Rule<never> = /* @__PURE__ */ flow(
  liftPredicate(isEmpty),
  map(emptyFault),
);

/** Refuses the names of a directory itself and of its parent. */
const refuseDots: Rule<never> = /* @__PURE__ */ flow(
  liftPredicate(isDotName),
  map(dotSegment),
);
