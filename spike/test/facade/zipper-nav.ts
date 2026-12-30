import type { SafeResult } from "../../src/facade/zipper/index.ts";
import { safeFollow, safeUp } from "../../src/facade/zipper/index.ts";
import { namesIn } from "../domain/zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import { pathTo, wayOf } from "./zipper-subjects.ts";

/**
 * A path that first goes up and then down, such as `../../src/lib`, which is
 * `{ ups: 2, names: ["src", "lib"] }`. Hodos has no such path, so this is
 * for the tests only.
 */
export interface Nav {
  readonly ups: number;
  readonly names: ReadonlyArray<string>;
}

/** The path with no moves. */
export const stay: Nav = { ups: 0, names: [] };

/** Joins two of them. An `up` cancels the last name before it. */
export const join = (first: Nav, second: Nav): Nav => {
  const kept = first.names.length - second.ups;
  return kept >= 0
    ? {
        ups: first.ups,
        names: [...first.names.slice(0, kept), ...second.names],
      }
    : { ups: first.ups - kept, names: second.names };
};

/** Goes up as often as it says, and then down through the names. */
export const go = (focused: Posix, { ups, names }: Nav) => {
  let result: SafeResult<Posix, { readonly code: string }> = {
    success: true,
    data: focused,
  };
  for (let count = 0; count < ups && result.success; count += 1)
    result = safeUp(result.data);
  return result.success ? safeFollow(result.data, wayOf(names)) : result;
};

/** Whether the first name is the one that the last `up` left. */
const comesBack = (at: string, { ups, names }: Nav) =>
  ups > 0 && names.length > 0 && namesIn(at).at(-ups) === names[0];

/** Whether the path has no adjacent upward and downward moves to cancel. */
export const isCanonical = (focused: Posix, nav: Nav): boolean =>
  !comesBack(pathTo(focused), nav);

/** Cancels the last `up` against the first name, as long as it can. */
export const reduce = (focused: Posix, nav: Nav): Nav => {
  const at = pathTo(focused);
  let reduced = nav;
  while (comesBack(at, reduced))
    reduced = { ups: reduced.ups - 1, names: reduced.names.slice(1) };
  return reduced;
};

/** Every list of at most `length` of the names. */
export const wordsOf = (
  names: ReadonlyArray<string>,
  length: number,
): ReadonlyArray<ReadonlyArray<string>> => {
  const empty: ReadonlyArray<string> = [];
  const extendWord = (word: ReadonlyArray<string>) => {
    const prepend = (name: string) => [name, ...word];
    return names.map(prepend);
  };
  let words: ReadonlyArray<ReadonlyArray<string>> = [empty];
  for (let added = 0; added < length; added += 1)
    words = [empty, ...words.flatMap(extendWord)];
  return words;
};

/** Every `Nav` with at most so many ups and names. */
export const navsOf = (
  names: ReadonlyArray<string>,
  ups: number,
  length: number,
): ReadonlyArray<Nav> => {
  const words = wordsOf(names, length);
  const pathsWithUps = (_: unknown, count: number) => {
    const addUps = (word: ReadonlyArray<string>): Nav => ({
      ups: count,
      names: word,
    });
    return words.map(addUps);
  };
  return Array.from({ length: ups + 1 }, pathsWithUps).flat();
};
