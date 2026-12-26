import type { TaggedUnion } from "./tagged.ts";

/**
 * The input is not a list. TypeScript refuses such a call, but a value of
 * type `any`, such as one from `JSON.parse`, can still be a text or a number.
 * An array with a hole, such as `new Array(3)`, gets this failure as well.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** The failure of an input that is not a list. */
export const notAList = (): NotAList => ({ _tag: "NotAList" });

/**
 * Whether an input is an array. A text such as `"ab"` has a length and
 * characters, but it is not a list of names, and neither is a `Set`.
 */
export const isList = (input: unknown): input is ReadonlyArray<unknown> =>
  Array.isArray(input);
