import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import { isAnySegment, isSegment } from "./segment.ts";
import type { TaggedUnion } from "./tagged.ts";
import type { Target } from "./target.ts";

/**
 * The input is not a name of the target. TypeScript refuses such a call, but
 * a value of type `any` can still be a text, or a name of another target whose
 * rules are different. In a list, `position` is the index of the first item
 * that is not a name.
 */
export type NotAName = TaggedUnion<{ NotAName: { position?: number } }>;

/** The failure of an item of a list that is not a name. */
export const notANameAt = (position: number): NotAName => ({
  _tag: "NotAName",
  position,
});

/** Keeps an input that is a name of the target. */
export const checkName = (target: Target) => {
  const isName = isSegment(target);
  return <Name>(input: Name): Result<Name, NotAName> =>
    isName(input) ? succeed(input) : fail(notAName());
};

/** Keeps an input that is a name of any target. */
export const checkAnyName = <Name>(input: Name): Result<Name, NotAName> =>
  isAnySegment(input) ? succeed(input) : fail(notAName());

/** The failure of an input that is not a name. */
const notAName = (): NotAName => ({ _tag: "NotAName" });
