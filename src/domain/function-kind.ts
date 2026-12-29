import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { TaggedUnion } from "./tagged.ts";

/** The input has to be a function, and is something that cannot be called. */
export type NotAFunction = TaggedUnion<{ NotAFunction: object }>;

/** Whether an input can be called. A class passes too. */
export const isFunction = (input: unknown): boolean =>
  typeof input === "function";

/** The failure of an input that cannot be called. */
export const notAFunction = (): NotAFunction => ({ _tag: "NotAFunction" });

/** Keeps an input that can be called. */
export const checkFunction = <F>(input: F): Result<F, NotAFunction> =>
  isFunction(input) ? succeed(input) : fail(notAFunction());
