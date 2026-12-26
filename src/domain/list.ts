import type { TaggedUnion } from "./tagged.ts";

/**
 * The input must be an array with an item at every index. This failure
 * covers both a non-array, such as `"ab"`, and an array with a hole, such
 * as `new Array(3)`.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** Reports an input that is not an array or has a hole. */
export const notAList = (): NotAList => ({ _tag: "NotAList" });

/**
 * Whether an input is an array. A text such as `"ab"` has a length and
 * characters, but it is not a list of names, and neither is a `Set`.
 */
export const isList = (input: unknown): input is ReadonlyArray<unknown> =>
  Array.isArray(input);
