import type { TaggedUnion } from "./tagged.ts";

/**
 * A constructor that takes an array reports this failure for any other input.
 * An operation that also accepts a `Set` or a generator reports it for a
 * non-iterable or for text, including `new String("ab")`. Both report it for
 * an array with a hole, such as `new Array(3)`.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** Reports that an input cannot supply the requested list. */
export const notAList = (): NotAList => ({ _tag: "NotAList" });

/** Whether an input is an array. Callers check for holes separately. */
export const isList = (input: unknown): input is ReadonlyArray<unknown> =>
  Array.isArray(input);
