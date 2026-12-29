import type { InvalidRoute } from "../../domain/invalid-route.ts";
import type { Result } from "../../domain/result.ts";
import type { PathPiece } from "../../domain/route-pieces.ts";
import type { RouteOf } from "../../domain/route-zipper.ts";
import type { Zipper } from "../../domain/zipper.ts";
import { routeAt } from "../../features/checked-changes.ts";

/**
 * Makes the route to the focus. The core says only that it is a route. This
 * gives it the types that the way of the zipper has.
 */
export function findRoute<Z extends Zipper<PathPiece, unknown>>(
  focused: Z,
): Result<RouteOf<Z>, InvalidRoute>;
/** Makes the route to the focus. */
export function findRoute(focused: Zipper<PathPiece, unknown>): unknown {
  return routeAt(focused);
}
