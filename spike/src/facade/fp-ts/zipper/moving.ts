import type { Either } from "fp-ts/lib/Either.js";
import { pipe } from "../../../domain/flow.ts";
import type { InvalidRoute } from "../../../domain/invalid-route.ts";
import type {
  MissingEntry,
  NameTaken,
  NoParent,
  SecondParameter,
} from "../../../domain/invalid-zipper.ts";
import type { NotAName } from "../../../domain/name-kind.ts";
import type { NotAPath } from "../../../domain/path-kind.ts";
import type { Path } from "../../../domain/path.ts";
import { flatMap } from "../../../domain/result.ts";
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
import type { PathPiece } from "../../../domain/route-pieces.ts";
import type { Segment } from "../../../domain/segment.ts";
import type { Endpoint, Target } from "../../../domain/target.ts";
import type { Tree } from "../../../domain/tree.ts";
import type { ClashOf } from "../../../domain/tree-name.ts";
import type { Zipper } from "../../../domain/zipper.ts";
import type { NotATree, NotAZipper } from "../../../domain/zipper-kind.ts";
import { checkZipper } from "../../../domain/zipper-kind.ts";
import type {
  InvalidEntries,
  NamedTree,
  NameFor,
  NameInput,
} from "../../../features/checked-trees.ts";
import type { NotATarget } from "../../../domain/zipper-kind.ts";
import { routeTreeOf, treeOf } from "../../../features/checked-trees.ts";
import * as core from "../../../features/checked-zippers.ts";
import { findRoute } from "../../zipper/typed.ts";
import { toEither } from "../either.ts";
import { add, enter, giveName, raise, takeOut } from "./typed.ts";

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
): Either<NotATarget | InvalidEntries, Tree<Segment<T>, A>> =>
  toEither(treeOf(target, value, children));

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
): Either<InvalidEntries | SecondParameter, Tree<PathPiece, A>>;
/** Checks the list again, because TypeScript does not know every list. */
export function routeTree<A>(
  value: A,
  children: ReadonlyArray<NamedTree<PathPiece, A>> = [],
): Either<InvalidEntries | SecondParameter, Tree<PathPiece, A>> {
  return toEither(routeTreeOf(value, children));
}

/**
 * Goes to the entry with the given name just below the focus. If there is
 * none, the failure is `MissingEntry`. In a tree of routes, the name is a
 * text for a fixed name, or a parameter with the very same conversion. Keep a
 * parameter such as `param("tab", oneOf("a", "b"))` in a constant, because two
 * calls of `oneOf` make two conversions.
 * It waits for the zipper, for use in a pipe.
 */
export const down =
  <const Name>(name: Name) =>
  <N extends NameFor<Name>, A, W>(
    focused: Waiting<N, A, W>,
  ): Either<
    MissingEntry | NotAZipper | NotAName,
    GivenEntered<N, A, W, Name>
  > =>
    enter<N, A, W, Name>(focused, name);

/**
 * Goes to the folder above the focus, with every edit that was made below it.
 * At the top, the failure is `NoParent`.
 */
export const up = <N, A, W>(
  focused: Waiting<N, A, W>,
): Either<NoParent | NotAZipper, GivenRaised<N, A, W>> =>
  raise<N, A, W>(focused);

/**
 * Goes down along a relative path, one name after the other. The path may be
 * a directory or a file, because a tree does not say which of its entries are
 * files. If a name on the way is missing, the failure is `MissingEntry`.
 * It waits for the zipper, for use in a pipe.
 */
export const follow =
  <T extends Target>(path: Path<T, "rel", Endpoint<T>>) =>
  <A>(
    focused: Zipper<Segment<T>, A>,
  ): Either<MissingEntry | NotAZipper | NotAPath, Zipper<Segment<T>, A>> =>
    toEither(core.goAlong<T, A>(focused, path));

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
): Either<InvalidRoute | NotAZipper, RouteOf<Z>> =>
  toEither(pipe(focused, checkZipper<Z>, flatMap(findRoute<Z>)));

/**
 * Adds a tree with a name as the last entry below the focus, and stays at the
 * focus. If an entry there has the name already, the failure is `NameTaken`.
 * In a tree of routes, a second parameter beside another one is refused as
 * `SecondParameter`, with the `names` of both.
 * It waits for the zipper, for use in a pipe.
 */
export const insert =
  <N, A>(name: NameInput<N>, tree: Tree<N, A>) =>
  <W>(
    focused: Waiting<N, A, W>,
  ): Either<
    NameTaken | ClashOf<N> | NotAZipper | NotAName | NotATree,
    Given<N, A, W>
  > =>
    add<N, A, W>(focused, name, tree);

/**
 * Takes out the entry at the focus, with everything below it, and goes to the
 * folder above. At the top, the failure is `NoParent`.
 */
export const remove = <N, A, W>(
  focused: Waiting<N, A, W>,
): Either<NoParent | NotAZipper, GivenRaised<N, A, W>> =>
  takeOut<N, A, W>(focused);

/**
 * Gives the entry at the focus another name, in the same place among the
 * others. At the top, the failure is `NoParent`, and if another entry of the
 * folder has the name, `NameTaken`. In a tree of routes, a parameter
 * beside another one is refused as `SecondParameter`, with the `names` of both.
 * It waits for the zipper, for use in a pipe.
 */
export const rename =
  <const Name>(name: Name) =>
  <N extends NameFor<Name>, A, W>(
    focused: Waiting<N, A, W>,
  ): Either<
    NoParent | NameTaken | ClashOf<N> | NotAZipper | NotAName,
    GivenRenamed<N, A, W, Name>
  > =>
    giveName<N, A, W, Name>(focused, name);
