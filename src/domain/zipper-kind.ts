import { isObject } from "./plain-object.ts";
import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { TaggedUnion } from "./tagged.ts";
import { isText } from "./text.ts";
import { isAnyTree, isTree } from "./tree.ts";
import type { NameKind } from "./tree-name.ts";
import { segmentKinds } from "./tree-name.ts";
import { isAnyZipper } from "./zipper.ts";

// TypeScript refuses the values that these checks refuse. A value of type
// `any` can still arrive, and so can `structuredClone(zipper)`, whose copy
// loses the private key.

/** The input is not a zipper that this copy of Hodos made. */
export type NotAZipper = TaggedUnion<{ NotAZipper: object }>;

/** The input is not a tree, or its names are of another kind. */
export type NotATree = TaggedUnion<{ NotATree: object }>;

/** The input is not one of the words of `Target`, such as `"posix"`. */
export type NotATarget = TaggedUnion<{ NotATarget: object }>;

/** The input that should work out new values cannot be called. */
export type NotAChange = TaggedUnion<{ NotAFunction: object }>;

/**
 * An item of a list is not a pair of a name and a tree, both of the right kind.
 * `position` is the index of the first such item.
 */
export type NotAnEntry = TaggedUnion<{ NotAnEntry: { position: number } }>;

/** The input does not say how the steps of a traversal are put together. */
export type NotAnApplicative = TaggedUnion<{ NotAnApplicative: object }>;

/** The limit of calls at once is not a whole number from 1 or `Infinity`. */
export type InvalidConcurrency = TaggedUnion<{ InvalidConcurrency: object }>;

/** Keeps a number of calls that may run at once. */
export const checkConcurrency = (
  limit: number,
): Result<number, InvalidConcurrency> =>
  limit === Infinity || (Number.isSafeInteger(limit) && limit > 0)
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
  isAnyZipper(input) ? succeed(input) : fail({ _tag: "NotAZipper" });

/** Keeps an input that is a tree with one kind of names. */
export const checkTree =
  <N>(kind: NameKind<N>) =>
  <Input>(input: Input): Result<Input, NotATree> => {
    const isOwnTree = isTree(kind);
    return isOwnTree(input) ? succeed(input) : fail(notATree());
  };

/** Keeps an input that is a tree of any target. */
export const checkAnyTree = <Input>(input: Input): Result<Input, NotATree> =>
  isAnyTree(input) ? succeed(input) : fail(notATree());

/** Keeps an input that is the word for a target. */
export const checkTarget = <T>(input: T): Result<T, NotATarget> =>
  isText(input) && Object.hasOwn(segmentKinds, input)
    ? succeed(input)
    : fail({ _tag: "NotATarget" });

/** Keeps an input that can be called. */
export const checkChange = <F>(input: F): Result<F, NotAChange> =>
  typeof input === "function" ? succeed(input) : fail({ _tag: "NotAFunction" });

/** The failure of an input that is not a tree of the target. */
const notATree = (): NotATree => ({ _tag: "NotATree" });

/** The failure of an item that is not a name with its tree. */
export const notAnEntry = (position: number): NotAnEntry => ({
  _tag: "NotAnEntry",
  position,
});

const isFunction = (input: unknown): boolean => typeof input === "function";
