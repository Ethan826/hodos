import assert from "node:assert/strict";
import { Result, identity } from "effect";

/** What a call did while its work was counted. */
export interface Work {
  /** How often a built-in function went over a list of the counted length. */
  readonly passes: number;
  /** How many patterns `RegExp` made from text. */
  readonly patterns: number;
}

/** Looks at the receiver and the arguments of a built-in function's call. */
type Note = (self: unknown, arguments_: ReadonlyArray<unknown>) => void;

/** The keys of an object that hold no walk over a list. */
const notWalks = new Set<string | symbol>([
  "at",
  "constructor",
  "pop",
  "prototype",
  "push",
]);
const walksOf = (owner: object) =>
  Reflect.ownKeys(owner).filter(key => !notWalks.has(key));

const lengthOf = (input: unknown): number =>
  typeof input === "object"
  && input !== null
  && "length" in input
  && typeof input.length === "number"
    ? input.length
    : 0;

/** A function that takes a note of each call and then runs the original. */
const noting = (original: object, note: Note): unknown => {
  const apply = (
    target: () => unknown,
    self: unknown,
    arguments_: ReadonlyArray<unknown>,
  ): unknown => {
    note(self, arguments_);
    return Reflect.apply(target, self, arguments_);
  };
  const construct = (
    target: () => unknown,
    arguments_: ReadonlyArray<unknown>,
  ): unknown => {
    note(undefined, arguments_);
    return Reflect.construct(target, arguments_);
  };
  return Reflect.construct(Proxy, [original, { apply, construct }]);
};

/** Replaces a built-in function and gives the step that puts it back. */
const replace = (owner: object, key: string | symbol, note: Note) => {
  const descriptor = Object.getOwnPropertyDescriptor(owner, key);
  const original: unknown = descriptor?.value;
  // `Array.prototype` also has data, such as its own `length`.
  if (typeof original !== "function") return () => undefined;
  const value = noting(original, note);
  Object.defineProperty(owner, key, { ...descriptor, value });
  return () => Object.defineProperty(owner, key, { ...descriptor });
};

/**
 * Runs a call once and counts its passes over lists of at least `length`
 * items. The counts do not depend on time, so they are the same on every
 * machine. A loop over the indices of a list is not counted.
 */
export const workOf = (length: number, call: () => unknown): Work => {
  let passes = 0;
  let patterns = 0;
  const noteList = (input: unknown) => {
    if (lengthOf(input) >= length) passes += 1;
  };
  const noteSelf: Note = self => {
    noteList(self);
  };
  const noteArgument: Note = (_, [input]) => {
    noteList(input);
  };
  // `Array.from` walks an array with its iterator, which `noteSelf` counts.
  const noteArrayLike: Note = (_, [input]) => {
    if (!Array.isArray(input)) noteList(input);
  };
  const notePattern: Note = () => {
    patterns += 1;
  };
  const restores = [
    replace(globalThis, "RegExp", notePattern),
    replace(Array, "from", noteArrayLike),
    ...walksOf(Object).map(key => replace(Object, key, noteArgument)),
    ...walksOf(Array.prototype).map(key =>
      replace(Array.prototype, key, noteSelf),
    ),
  ];
  const count = (): Work => {
    call();
    return { passes, patterns };
  };
  const restoreOriginal = (restore: () => void) => {
    restore();
  };
  const counted = Result.try({ try: count, catch: identity });
  restores.forEach(restoreOriginal);
  return Result.match(counted, { onFailure: failCount, onSuccess: identity });
};

/** Reports a failed workload after restoring the original built-ins. */
const failCount = (reason: unknown): never =>
  assert.fail(new Error("The counted call failed", { cause: reason }));
