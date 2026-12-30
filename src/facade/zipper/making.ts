import { pipe } from "../../domain/flow.ts";
import type { PathPiece } from "../../domain/route-pieces.ts";
import type { CheckEntries } from "../../domain/route-zipper.ts";
import type { Segment } from "../../domain/segment.ts";
import type { Target } from "../../domain/target.ts";
import type { Tree } from "../../domain/tree.ts";
import type { NamedTree } from "../../features/checked-trees.ts";
import { routeTreeOf, treeOf } from "../../features/checked-trees.ts";
import type {
  InvalidRouteEntries,
  InvalidTree,
} from "../../format/coded-zipper-failure.ts";
import {
  routeEntriesFailure,
  treeFailure,
} from "../../format/public-zipper-failure.ts";
import type { SafeResult } from "../safe-result.ts";
import { toSafe } from "../safe-result.ts";
import { dataOrThrow } from "../throwing.ts";

const toTree = /* @__PURE__ */ toSafe(treeFailure);
const toRouteTree = /* @__PURE__ */ toSafe(routeEntriesFailure);

/**
 * Makes a tree in memory, such as a snapshot of a folder. It has a value of
 * any type at the top, and a list of the names just below the top, each with
 * its own tree. The names are checked names of the target, such as those of
 * `posix.segment`. The order of the list is kept. Leave the list out for an
 * entry with nothing below it.
 *
 * Two names in one list must differ. They are compared exactly, letter case
 * and Unicode form included, as `equals` compares paths. The names `A` and
 * `a` can be together for every target, including `"win32"`. Most Windows
 * folders cannot store both names side by side.
 *
 * An invalid list throws a plain `Error` with the failure in `cause`.
 * `RepeatedName` gives the index of the first occurrence in `position`.
 * `NotAnEntry` gives the index of a pair that lacks a name and tree of the
 * requested target. `safeTree` returns these failures as values.
 *
 * @example
 * ```ts
 * const project = tree("posix", 0, [
 *   [posix.segment("README.md"), tree("posix", 120)],
 *   [posix.segment("src"), tree("posix", 0, [
 *     [posix.segment("index.ts"), tree("posix", 80)],
 *   ])],
 * ]);
 * ```
 */
export const tree = <T extends Target, A>(
  target: T,
  value: A,
  children: ReadonlyArray<NamedTree<Segment<T>, A>> = [],
): Tree<Segment<T>, A> => pipe(safeTree(target, value, children), dataOrThrow);

/** Makes a tree as `tree` does, and returns the tree or the failure. */
export const safeTree = <T extends Target, A>(
  target: T,
  value: A,
  children: ReadonlyArray<NamedTree<Segment<T>, A>> = [],
): SafeResult<Tree<Segment<T>, A>, InvalidTree> =>
  pipe(treeOf(target, value, children), toTree);

/**
 * Makes a tree whose names are the pieces of routes. A text is a fixed name,
 * and `param("userId", integer)` of `hodos-path/routes` makes a parameter.
 *
 * An entry can have at most one parameter just below it. A router gets the
 * pattern of a route without its conversions, so it cannot tell two parameters
 * apart, whatever they accept. TypeScript refuses a second one in a list that
 * is written out. For any other list, this throws a plain `Error` whose
 * `cause` has the code `SecondParameter` and the `names` of both. There are
 * two ways out. Use fixed names for a few known words, such as `"new"` beside
 * `param("userId", integer)`. Or use one parameter whose conversion accepts
 * both.
 *
 * Keep a parameter in a constant if you want to move to it by `safeDown`.
 *
 * @example
 * ```ts
 * const userId = param("userId", integer);
 * const site = routeTree("home", [
 *   ["users", routeTree("all users", [
 *     [userId, routeTree("one user", [["settings", routeTree("settings")]])],
 *   ])],
 * ]);
 * ```
 */
export function routeTree<
  A,
  const Entries extends ReadonlyArray<NamedTree<PathPiece, A>>,
>(value: A, children?: Entries & CheckEntries<Entries>): Tree<PathPiece, A>;
/** Checks the list again, because TypeScript does not know every list. */
export function routeTree<A>(
  value: A,
  children: ReadonlyArray<NamedTree<PathPiece, A>> = [],
): Tree<PathPiece, A> {
  return pipe(routeTreeOf(value, children), toRouteTree, dataOrThrow);
}

/** Makes a tree as `routeTree` does, and returns the tree or the failure. */
export function safeRouteTree<
  A,
  const Entries extends ReadonlyArray<NamedTree<PathPiece, A>>,
>(
  value: A,
  children?: Entries & CheckEntries<Entries>,
): SafeResult<Tree<PathPiece, A>, InvalidRouteEntries>;
/** Checks the list again, because TypeScript does not know every list. */
export function safeRouteTree<A>(
  value: A,
  children: ReadonlyArray<NamedTree<PathPiece, A>> = [],
): SafeResult<Tree<PathPiece, A>, InvalidRouteEntries> {
  return pipe(routeTreeOf(value, children), toRouteTree);
}
