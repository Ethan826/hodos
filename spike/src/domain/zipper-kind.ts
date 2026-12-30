import { isFunction } from "./function-kind.ts";
import { isObject } from "./plain-object.ts";
import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { TaggedUnion } from "./tagged.ts";
import { isText } from "./text.ts";
import { isAnyTree, isTree } from "./tree.ts";
import type { NameKind, NameWord } from "./tree-name.ts";
import { segmentKinds } from "./tree-name.ts";
import { isAnyZipper, zipperKind } from "./zipper.ts";

// TypeScript refuses calls with the wrong argument types, but a value of
// type `any` can still reach these checks. A copy made by `structuredClone`
// keeps its TypeScript type, but loses the private key of a zipper or tree.

/**
 * The input lacks this copy of Hodos's private zipper key or has names of
 * the wrong kind. `structuredClone(zipper)` loses that key.
 */
export type NotAZipper = TaggedUnion<{ NotAZipper: object }>;

/** The input is not a tree, or its names are of another kind. */
export type NotATree = TaggedUnion<{ NotATree: object }>;

/**
 * The input is not the word for a target. The four words are `"posix"`,
 * `"win32"`, `"url"`, and `"native"`.
 */
export type NotATarget = TaggedUnion<{ NotATarget: object }>;

/**
 * An item of a list is not a pair of a name and a tree, both of the right kind.
 * `position` is the index of the first such item.
 */
export type NotAnEntry = TaggedUnion<{ NotAnEntry: { position: number } }>;

/**
 * The input does not say how the steps of a traversal are put together. That
 * takes an applicative, as fp-ts has them: an object with the functions `of`,
 * `map`, and `ap` for one kind of result. For example, that of `Option` gives
 * `None` as soon as one step gives `None`.
 */
export type NotAnApplicative = TaggedUnion<{ NotAnApplicative: object }>;

/** The limit is outside the positive safe integers and `Infinity`. */
export type InvalidConcurrency = TaggedUnion<{ InvalidConcurrency: object }>;

/**
 * Keeps a limit of calls that may run at once: a whole number from 1, or
 * `Infinity` for no limit. It refuses 0, `1.5`, and `NaN`, and a number above
 * `Number.MAX_SAFE_INTEGER`, which JavaScript cannot count one by one.
 */
export const checkConcurrency = (
  limit: number,
): Result<number, InvalidConcurrency> =>
  isConcurrencyLimit(limit)
    ? succeed(limit)
    : fail({ _tag: "InvalidConcurrency" });

/** Keeps an input that has the three functions of an applicative. */
export const checkApplicative = <F>(input: F): Result<F, NotAnApplicative> =>
  isObject(input)
  && "map" in input
  && "ap" in input
  && "of" in input
  && [input.map, input.ap, input.of].every(isFunction)
    ? succeed(input)
    : fail({ _tag: "NotAnApplicative" });

/** Keeps an input that is a zipper. */
export const checkZipper = <Z>(input: Z): Result<Z, NotAZipper> =>
  isAnyZipper(input) ? succeed(input) : fail(notAZipper());

/** Keeps a zipper whose names belong to the requested kind. */
export const checkZipperOf =
  (word: NameWord) =>
  <Input>(input: Input): Result<Input, NotAZipper> =>
    isAnyZipper(input) && zipperKind(input).word === word
      ? succeed(input)
      : fail(notAZipper());

/** Keeps an input that is a tree with one kind of names. */
export const checkTree =
  <N>(kind: NameKind<N>) =>
  <Input>(input: Input): Result<Input, NotATree> => {
    const isOwnTree = isTree(kind);
    return isOwnTree(input) ? succeed(input) : fail(notATree());
  };

/** Keeps a tree of any name kind, including a tree of routes. */
export const checkAnyTree = <Input>(input: Input): Result<Input, NotATree> =>
  isAnyTree(input) ? succeed(input) : fail(notATree());

/** Keeps an input that is the word for a target. */
export const checkTarget = <T>(input: T): Result<T, NotATarget> =>
  isText(input) && Object.hasOwn(segmentKinds, input)
    ? succeed(input)
    : fail({ _tag: "NotATarget" });

/** The failure of an item that is not a name with its tree. */
export const notAnEntry = (position: number): NotAnEntry => ({
  _tag: "NotAnEntry",
  position,
});

const notAZipper = (): NotAZipper => ({ _tag: "NotAZipper" });

/** The failure of an input that is not a tree of the target. */
const notATree = (): NotATree => ({ _tag: "NotATree" });

/** A finite limit must be a positive integer JavaScript can count exactly. */
const isConcurrencyLimit = (limit: number): boolean =>
  limit === Infinity || (Number.isSafeInteger(limit) && limit > 0);
