import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { TaggedUnion } from "./tagged.ts";

/** The input does not have JavaScript's `"function"` type. */
export type NotAFunction = TaggedUnion<{ NotAFunction: object }>;

/** Whether `typeof` returns `"function"`. A class passes this check too. */
export const isFunction = (input: unknown): boolean =>
  typeof input === "function";

/** Reports an input that does not have the `"function"` type. */
export const notAFunction = (): NotAFunction => ({ _tag: "NotAFunction" });

/** Keeps an input with the `"function"` type without calling it. */
export const checkFunction = <F>(input: F): Result<F, NotAFunction> =>
  isFunction(input) ? succeed(input) : fail(notAFunction());
