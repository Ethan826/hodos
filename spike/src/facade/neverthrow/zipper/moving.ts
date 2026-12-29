import type {
  CheckEntries,
  CheckWay,
  Given,
  GivenEntered,
  GivenRaised,
  GivenRenamed,
  RouteOf,
  Waiting,
} from "../../../domain/route-zipper.ts";
import type { Result } from "neverthrow";
import type { Path } from "../../../domain/path.ts";
import type { PathPiece } from "../../../domain/route-pieces.ts";
import type { Segment } from "../../../domain/segment.ts";
import type { Endpoint, Target } from "../../../domain/target.ts";
import type { Tree } from "../../../domain/tree.ts";
import type { Zipper } from "../../../domain/zipper.ts";
import type { NamedTree, NameInput } from "../../../features/checked-trees.ts";
import type {
  NameRefusal,
  PathRefusal,
} from "../../../format/coded-failure.ts";
import type { InvalidRoute } from "../../../format/coded-route-failure.ts";
import type {
  InvalidRouteEntries,
  InvalidTree,
  MissingEntry,
  NameClash,
  NameTaken,
  NoParent,
  NotATree,
  NotAZipper,
} from "../../../format/coded-zipper-failure.ts";
import { safeInsert, safeRemove, safeRename } from "../../zipper/editing.ts";
import { safeRouteTree, safeTree } from "../../zipper/making.ts";
import {
  safeDown,
  safeFollow,
  safeRouteTo,
  safeUp,
} from "../../zipper/moving.ts";
import { toResult } from "../result.ts";

/**
 * Makes a tree in memory, such as a snapshot of a folder: a value, and a list
 * of the names just below it, each with its own tree. Leave the list out for
 * an entry with nothing below it. A name that comes twice in the list is
 * refused as `RepeatedName`, with the position of the first one. Names are
 * compared exactly, letter case and Unicode form included. `tree` of
 * `hodos-path/zipper` makes the same tree and throws instead, which is
 * shorter for a tree that is written in the program.
 */
export const tree = <T extends Target, A>(
  target: T,
  value: A,
  children: ReadonlyArray<NamedTree<Segment<T>, A>> = [],
): Result<Tree<Segment<T>, A>, InvalidTree> =>
  toResult(safeTree(target, value, children));

/**
 * Makes a tree whose names are the pieces of routes. A text is a fixed name,
 * and `param("userId", integer)` of the entry for routes makes a parameter.
 *
 * An entry can have at most one parameter just below it, because a router gets
 * the pattern of a route without its conversions, and cannot tell two
 * parameters apart. TypeScript refuses a second one in a list that is written
 * out, and otherwise it is refused as `SecondParameter`, with both names. Use
 * fixed names for a few known words, or one parameter whose conversion
 * accepts both.
 */
export function routeTree<
  A,
  const Entries extends ReadonlyArray<NamedTree<PathPiece, A>>,
>(
  value: A,
  children?: Entries & CheckEntries<Entries>,
): Result<Tree<PathPiece, A>, InvalidRouteEntries>;
/** Checks the list again, because TypeScript does not know every list. */
export function routeTree<A>(
  value: A,
  children: ReadonlyArray<NamedTree<PathPiece, A>> = [],
): Result<Tree<PathPiece, A>, InvalidRouteEntries> {
  return toResult(safeRouteTree(value, children));
}

/**
 * Goes to the entry with the given name just below the focus. If there is
 * none, the failure is `MissingEntry`. In a tree of routes, the name is a
 * text for a fixed name, or a parameter with the very same conversion. Keep a
 * parameter such as `param("tab", oneOf("a", "b"))` in a constant, because two
 * calls of `oneOf` make two conversions.
 */
export function down<N, A, W, const Name extends NameInput<NoInfer<N>>>(
  focused: Waiting<N, A, W>,
  name: Name,
): Result<GivenEntered<N, A, W, Name>, MissingEntry | NotAZipper | NameRefusal>;
/** The core knows nothing of ways, so the type above adds them. */
export function down<N, A>(
  focused: Zipper<N, A>,
  name: NameInput<NoInfer<N>>,
): unknown {
  return toResult(safeDown(focused, name));
}

/**
 * Goes to the folder above the focus, with every edit that was made below it.
 * At the top, the failure is `NoParent`.
 */
export function up<N, A, W>(
  focused: Waiting<N, A, W>,
): Result<GivenRaised<N, A, W>, NoParent | NotAZipper>;
/** The core knows nothing of ways, so the type above adds them. */
export function up<N, A>(focused: Zipper<N, A>): unknown {
  return toResult(safeUp(focused));
}

/**
 * Goes down along a relative path, one name after the other. The path may be
 * a directory or a file, because a tree does not say which of its entries are
 * files. If a name on the way is missing, the failure is `MissingEntry`.
 */
export const follow = <T extends Target, A>(
  focused: Zipper<Segment<T>, A>,
  path: Path<NoInfer<T>, "rel", Endpoint<NoInfer<T>>>,
): Result<Zipper<Segment<T>, A>, MissingEntry | NotAZipper | PathRefusal> =>
  toResult(safeFollow<T, A>(focused, path));

/**
 * Gives the route from the top of a tree of routes to the focus, without a
 * query. The functions of the entry for routes take it, such as `pattern`.
 *
 * TypeScript knows the names by which the program moved, so the route has the
 * types of its values. It loses them in a step of `extend`, below `children`,
 * and after a move by a name that is not a literal. Then each value has the
 * type `unknown`, and is checked when a URL is written.
 *
 * A route cannot have a parameter name twice, as after two moves by
 * `param("userId", integer)`. TypeScript refuses that if it knows the way.
 * Otherwise the failure is `RepeatedName` with that name.
 */
export const routeTo = <Z extends Zipper<PathPiece, unknown>>(
  focused: Z & CheckWay<Z>,
): Result<RouteOf<Z>, InvalidRoute | NotAZipper> =>
  toResult(safeRouteTo<Z>(focused));

/**
 * Adds a tree with a name as the last entry below the focus, and stays at the
 * focus. If an entry there has the name already, the failure is `NameTaken`.
 * In a tree of routes, a second parameter beside another one is refused as
 * `SecondParameter`, with the `names` of both.
 */
export function insert<N, A, W>(
  focused: Waiting<N, A, W>,
  name: NameInput<NoInfer<N>>,
  tree: Tree<NoInfer<N>, NoInfer<A>>,
): Result<
  Given<N, A, W>,
  NameTaken | NameClash<N> | NotAZipper | NameRefusal | NotATree
>;
/** The core knows nothing of ways, so the type above adds them. */
export function insert<N, A>(
  focused: Zipper<N, A>,
  name: NameInput<NoInfer<N>>,
  tree: Tree<N, A>,
): unknown {
  return toResult(safeInsert(focused, name, tree));
}

/**
 * Takes out the entry at the focus, with everything below it, and goes to the
 * folder above. At the top, the failure is `NoParent`.
 */
export function remove<N, A, W>(
  focused: Waiting<N, A, W>,
): Result<GivenRaised<N, A, W>, NoParent | NotAZipper>;
/** The core knows nothing of ways, so the type above adds them. */
export function remove<N, A>(focused: Zipper<N, A>): unknown {
  return toResult(safeRemove(focused));
}

/**
 * Gives the entry at the focus another name, in the same place among the
 * others. At the top, the failure is `NoParent`, and if another entry of the
 * folder has the name, `NameTaken`. In a tree of routes, a parameter
 * beside another one is refused as `SecondParameter`, with the `names` of both.
 */
export function rename<N, A, W, const Name extends NameInput<NoInfer<N>>>(
  focused: Waiting<N, A, W>,
  name: Name,
): Result<
  GivenRenamed<N, A, W, Name>,
  NoParent | NameTaken | NameClash<N> | NotAZipper | NameRefusal
>;
/** The core knows nothing of ways, so the type above adds them. */
export function rename<N, A>(
  focused: Zipper<N, A>,
  name: NameInput<NoInfer<N>>,
): unknown {
  return toResult(safeRename(focused, name));
}
