import type { InvalidRoute } from "../../domain/invalid-route.ts";
import type { Result } from "../../domain/result.ts";
import type { PathPiece } from "../../domain/route-pieces.ts";
import type { RouteOf } from "../../domain/route-zipper.ts";
import type { Zipper } from "../../domain/zipper.ts";
import { routeAt } from "../../features/route-of-zipper.ts";

/**
 * Makes the route to the focus of a checked route zipper. When the zipper
 * records a parameter such as `param("id", integer)` in its type, the route
 * uses that parameter's name and value type.
 */
export function findRoute<Z extends Zipper<PathPiece, unknown>>(
  focused: Z,
): Result<RouteOf<Z>, InvalidRoute>;
/** The core builds the route without tracking the zipper's way in its type. */
export function findRoute(focused: Zipper<PathPiece, unknown>): unknown {
  return routeAt(focused);
}
