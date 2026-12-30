import type { SecondParameter } from "./invalid-zipper.ts";
import type { NotAName } from "./name-kind.ts";
import { notAName } from "./name-kind.ts";
import type { Option } from "./option.ts";
import { none } from "./option.ts";
import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { PathPiece } from "./route-pieces.ts";
import type { Segment } from "./segment.ts";
import { isSegment, textOf } from "./segment.ts";
import type { Target } from "./target.ts";

/**
 * The failure of two different names that cannot be in one folder, such as two
 * parameters. Two file names that differ can always be there.
 */
export type ClashOf<N> = N extends PathPiece ? SecondParameter : never;

/**
 * What the code of trees and zippers needs to know about names. The same code
 * works for the names of files and for the pieces of routes, and this record
 * has everything in which the two differ.
 */
export interface NameKind<in out N> {
  readonly word: NameWord;
  /**
   * Gives the text by which a name is found. Two entries of one folder cannot
   * have the same key, so names that must not stand beside each other have one
   * key.
   */
  readonly keyOf: (name: N) => string;
  /** Whether two names with the same key are the same name. */
  readonly isSame: (left: N, right: N) => boolean;
  /**
   * The failure to report for two names that have one key. `None` says that
   * there is no special one, and the second name counts as repeated or taken.
   */
  readonly clash: (first: N, second: N) => Option<ClashOf<N>>;
  /** Keeps a checked name of this kind or reports `NotAName`. */
  readonly admit: (input: unknown) => Result<N, NotAName>;
  /** What to print of a name with `console.log`. */
  readonly show: (name: N) => unknown;
}

/** Which names a tree has, those of a path target or the pieces of a route. */
export type NameWord = Target | typeof routeWord;

/** The name kind for a tree of route pieces. */
export const routeWord = "route";

/** Whether the name kind belongs to one of the path targets. */
export const isTargetWord = (word: NameWord): word is Target =>
  word !== routeWord;

/**
 * Returns a `Segment<T>` from an unknown input that is a name of the target.
 * Text and other values fail with `NotAName`. `checkName` keeps the type of
 * its input, so its success type for an unknown input is still `unknown`.
 */
const admitSegment = <T extends Target>(target: T) => {
  const isName = isSegment(target);
  return (input: unknown): Result<Segment<T>, NotAName> =>
    isName(input) ? succeed(input) : fail(notAName());
};

/** The kinds of names for every target. */
type SegmentKinds = { readonly [T in Target]: NameKind<Segment<T>> };

/**
 * Makes the name policy for a target. It admits segments of that target
 * and uses their text for keys, comparison, and display. Texts that differ in
 * case or Unicode form are distinct names, including on Windows.
 */
const segmentKind = <T extends Target>(target: T): NameKind<Segment<T>> => {
  const isSame = (left: Segment<T>, right: Segment<T>) =>
    textOf(left) === textOf(right);
  return Object.freeze({
    word: target,
    keyOf: textOf,
    isSame,
    clash: none,
    admit: admitSegment(target),
    show: textOf,
  });
};

/** One object for each target, so that equal trees refer to the same one. */
export const segmentKinds: SegmentKinds = {
  posix: /* @__PURE__ */ segmentKind("posix"),
  win32: /* @__PURE__ */ segmentKind("win32"),
  url: /* @__PURE__ */ segmentKind("url"),
  native: /* @__PURE__ */ segmentKind("native"),
};
