import type { TaggedUnion } from "./tagged.ts";

/**
 * The input is not text. TypeScript refuses such a call, but a value of type
 * `any`, such as one from `JSON.parse`, can still be a number or a list.
 */
export type NotText = TaggedUnion<{ NotText: object }>;

/** The failure of an input that is not text. */
export const notText = (): NotText => ({ _tag: "NotText" });

/**
 * Whether the input is a primitive string. This also refuses boxed strings
 * such as `new String("a")`. Check before the name rules, because a regular
 * expression can convert a list such as `[".."]` to text.
 */
export const isText = (input: unknown): input is string =>
  typeof input === "string";
