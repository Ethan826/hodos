import { hasHole } from "./holes.ts";
import type { NotAList } from "./list.ts";
import { isList, notAList } from "./list.ts";
import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";

/**
 * Gathers the items of an array or another iterable in order. It reads the
 * items once because a generator can run only once. It returns `NotAList` for
 * a non-iterable, a string (including `new String("a")`), or an array with a
 * hole, such as `new Array(3)`.
 */
export const gatherItems = <Item>(
  input: Iterable<Item>,
): Result<ReadonlyArray<Item>, NotAList> =>
  isIterable(input) && !isSparse(input)
    ? succeed(Array.from(input))
    : fail(notAList());

/**
 * Whether an input can give its items one at a time, as `for (const item of
 * input)` asks for them. An array, a `Set` and a running generator can. A text
 * can too, one character at a time, but a text is never a list of paths, so
 * this check refuses it, also as an object made with `new String("a")`.
 */
const isIterable = (input: unknown): input is Iterable<unknown> =>
  isObject(input)
  && !isTextObject(input)
  && Symbol.iterator in input
  && typeof input[Symbol.iterator] === "function";

/**
 * Whether an input is a text wrapped in an object, as `new String("a")` makes
 * it. The built-in `toString` gives its kind, also for an object from another
 * frame of a page.
 */
const isTextObject = (input: object): boolean =>
  Object.prototype.toString.call(input) === "[object String]";

/** Whether an input can have members of its own. A function can. */
const isObject = (input: unknown): input is object =>
  typeof input === "function" || (typeof input === "object" && input !== null);

/** Whether an input is an array with a hole. Other iterables have none. */
const isSparse = (input: unknown): boolean => isList(input) && hasHole(input);
