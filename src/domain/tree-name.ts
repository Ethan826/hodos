import type { NotAName } from "./name-kind.ts";
import { notAName } from "./name-kind.ts";
import type { SecondParameter } from "./invalid-zipper.ts";
import type { Option } from "./option.ts";
import { none } from "./option.ts";
import type { Result } from "./result.ts";
import type { PathPiece } from "./route-pieces.ts";
import { fail, succeed } from "./result.ts";
import type { Segment } from "./segment.ts";
import { isSegment, textOf } from "./segment.ts";
import type { Target } from "./target.ts";

/** Which names a tree has: those of a target, or the pieces of a route. */
export type NameWord = Target | "route";

/** What can refuse two names beside each other. For files, nothing can. */
export type ClashOf<N> = N extends PathPiece ? SecondParameter : never;

/**
 * What a tree needs to know about its names. The tree and the zipper are the
 * same code for the names of files and for the pieces of routes, and ask this
 * record for everything that differs.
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
   * The failure of two names that have one key but may not stand beside each
   * other for another reason than being the same.
   */
  readonly clash: (first: N, second: N) => Option<ClashOf<N>>;
  /** Reads a name as a caller writes it. */
  readonly admit: (input: unknown) => Result<N, NotAName>;
  /** What to print of a name with `console.log`. */
  readonly show: (name: N) => unknown;
}

/** Keeps a name of the target, and refuses a text and any other value. */
const admitSegment = <T extends Target>(target: T) => {
  const isName = isSegment(target);
  return (input: unknown): Result<Segment<T>, NotAName> =>
    isName(input) ? succeed(input) : fail(notAName());
};

/** The names of a target: their text is all that there is to know. */
const segmentKind = <T extends Target>(target: T): NameKind<Segment<T>> =>
  Object.freeze({
    word: target,
    keyOf: textOf,
    isSame: (left: Segment<T>, right: Segment<T>) =>
      textOf(left) === textOf(right),
    clash: none,
    admit: admitSegment(target),
    show: textOf,
  });

/** The kinds of names for every target. */
type SegmentKinds = { readonly [T in Target]: NameKind<Segment<T>> };

/** One kind for each target, so equal trees hold the same one. */
export const segmentKinds: SegmentKinds = {
  posix: /* @__PURE__ */ segmentKind("posix"),
  win32: /* @__PURE__ */ segmentKind("win32"),
  url: /* @__PURE__ */ segmentKind("url"),
  native: /* @__PURE__ */ segmentKind("native"),
};
