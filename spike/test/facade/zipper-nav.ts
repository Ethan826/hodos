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

export const isCanonical = (focused: Posix, nav: Nav): boolean =>
  !comesBack(pathTo(focused), nav);

/** Cancels the last `up` against the first name, as long as it can. */
export const reduce = (focused: Posix, nav: Nav): Nav => {
  let reduced = nav;
  while (comesBack(pathTo(focused), reduced))
    reduced = { ups: reduced.ups - 1, names: reduced.names.slice(1) };
  return reduced;
};

/** Every list of at most `length` of the names. */
export const wordsOf = (
  names: ReadonlyArray<string>,
  length: number,
): ReadonlyArray<ReadonlyArray<string>> =>
  length === 0
    ? [[]]
    : [
        [],
        ...wordsOf(names, length - 1).flatMap(word =>
          names.map(name => [name, ...word]),
        ),
      ];

/** Every `Nav` with at most so many ups and names. */
export const navsOf = (
  names: ReadonlyArray<string>,
  ups: number,
  length: number,
): ReadonlyArray<Nav> =>
  Array.from({ length: ups + 1 }, (_, count) =>
    wordsOf(names, length).map(word => ({ ups: count, names: word })),
  ).flat();
