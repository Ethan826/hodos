import type {
  CheckWay,
  GivenEntered,
  GivenRaised,
  RouteOf,
  Waiting,
} from "../../domain/route-zipper.ts";
import { identity, pipe } from "../../domain/flow.ts";
import type { Path } from "../../domain/path.ts";
import { flatMap, mapError } from "../../domain/result.ts";
import type { PathPiece } from "../../domain/route-pieces.ts";
import type { Segment } from "../../domain/segment.ts";
import type { Endpoint, Target } from "../../domain/target.ts";
import { routeWord } from "../../domain/tree-name.ts";
import type { Zipper } from "../../domain/zipper.ts";
import { checkZipperOf } from "../../domain/zipper-kind.ts";
import type { NameInput } from "../../features/checked-trees.ts";
import * as core from "../../features/checked-zippers.ts";
import type { NameRefusal, PathRefusal } from "../../format/coded-failure.ts";
import type { InvalidRoute } from "../../format/coded-route-failure.ts";
import type {
  MissingEntry,
  NoParent,
  NotAZipper,
} from "../../format/coded-zipper-failure.ts";
import {
  downFailure,
  followFailure,
  parentFailure,
  zipperFailure,
} from "../../format/public-zipper-failure.ts";
import { routeFailure } from "../../format/public-route-failure.ts";
import type { SafeResult } from "../safe-result.ts";
import { toSafe } from "../safe-result.ts";
import { findRoute } from "./typed.ts";

// A move can fail in a program that is right, because a name can be missing.
// So each move returns its failure, and has no form that throws.

const toDown = /* @__PURE__ */ toSafe(downFailure);
const toFollowed = /* @__PURE__ */ toSafe(followFailure);
const toUp = /* @__PURE__ */ toSafe(parentFailure);
const toZipper = /* @__PURE__ */ mapError(zipperFailure);
const toRoute = /* @__PURE__ */ mapError(routeFailure);
const toResult = /* @__PURE__ */ toSafe(identity<InvalidRoute | NotAZipper>);
const checkRouteZipper = /* @__PURE__ */ checkZipperOf(routeWord);

/**
 * Goes to the entry with the given name just below the focus. If there is
 * none, the failure has the code `MissingEntry`. Names are compared exactly,
 * letter case included. It takes the same time however many entries the
 * folder has.
 *
 * In a tree of routes, the name is a text for a fixed name, or a parameter
 * that `param` made. A parameter is found if its name is the same and its
 * conversion is the very same one. Two calls of `oneOf` make two conversions,
 * so keep a parameter such as `param("tab", oneOf("a", "b"))` in a constant,
 * and use it for the tree and for the move.
 */
export function safeDown<N, A, W, const Name extends NameInput<NoInfer<N>>>(
  focused: Waiting<N, A, W>,
  name: Name,
): SafeResult<
  GivenEntered<N, A, W, Name>,
  MissingEntry | NotAZipper | NameRefusal
>;
/** The core knows nothing of ways, so the type above adds them. */
export function safeDown<N, A>(focused: Zipper<N, A>, name: unknown): unknown {
  return pipe(core.goDown(focused, name), toDown);
}

/**
 * Goes to the folder above the focus. That folder has every edit that was
 * made below it. Going down and at once up again gives the zipper from before.
 * At the top, the failure has the code `NoParent`.
 *
 * After an edit this copies the list of the folder's entries, so it takes
 * time in proportion to their number. Without an edit it copies nothing.
 */
export function safeUp<N, A, W>(
  focused: Waiting<N, A, W>,
): SafeResult<GivenRaised<N, A, W>, NoParent | NotAZipper>;
/** The core knows nothing of ways, so the type above adds them. */
export function safeUp<N, A>(focused: Zipper<N, A>): unknown {
  return pipe(core.goUp(focused), toUp);
}

/**
 * Goes down along a relative path, one name after the other. Following
 * `append(first, second)` ends where following `first` and then `second`
 * ends, and it fails when one of the two does. The empty path stays at the
 * focus. If a name on the way is missing, the failure has the code
 * `MissingEntry`.
 *
 * The path may be a directory or a file, because a tree does not say which
 * of its entries are files.
 *
 * @example
 * ```ts
 * const way = posix.parse("rel", "file", "src/index.ts");
 * const found = safeFollow(zipper(project), way);
 * if (found.success) extract(found.data); // 80
 * ```
 */
export const safeFollow = <T extends Target, A>(
  focused: Zipper<Segment<T>, A>,
  path: Path<NoInfer<T>, "rel", Endpoint<NoInfer<T>>>,
): SafeResult<Zipper<Segment<T>, A>, MissingEntry | NotAZipper | PathRefusal> =>
  pipe(core.goAlong<T, A>(focused, path), toFollowed);

/**
 * Gives the route from the top of a tree of routes to the focus. The route
 * has no query and works with functions such as `pattern` and `safeRender`
 * from `hodos-path/routes`. The top renders as `/`. All other entries render
 * without a trailing slash.
 *
 * TypeScript knows the names by which the program moved, so the route has the
 * types of its values. It loses them in a step of `extend`, below `children`,
 * and after a move by a name that is not a literal. Then each value has the
 * type `unknown`, and is checked when a URL is written.
 *
 * A route cannot have a parameter name twice, as after two moves by
 * `param("userId", integer)`. TypeScript refuses that if it knows the way.
 * Otherwise the failure has the code `RepeatedName` with that name.
 * A zipper over a tree of files gives `NotAZipper`, even at the top.
 */
export const safeRouteTo = <Z extends Zipper<PathPiece, unknown>>(
  focused: Z & CheckWay<Z>,
): SafeResult<RouteOf<Z>, InvalidRoute | NotAZipper> => {
  const find = (checked: Z) => pipe(findRoute(checked), toRoute);
  return pipe(focused, checkRouteZipper<Z>, toZipper, flatMap(find), toResult);
};
