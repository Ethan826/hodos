import { flow } from "../domain/flow.ts";
import type { InvalidRoute } from "../domain/invalid-route.ts";
import type { Result } from "../domain/result.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import type { AnyRoute } from "../domain/route.ts";
import { routeOfPieces } from "../domain/route.ts";
import type { Zipper } from "../domain/zipper.ts";
import { segments } from "../domain/zipper.ts";

/**
 * Takes a checked route zipper and makes the route from its root to the
 * focus, with neither a query nor a trailing slash. Refuses a parameter name
 * used twice on the way.
 */
export const routeAt: (
  zipper: Zipper<PathPiece, unknown>,
) => Result<AnyRoute, InvalidRoute> = /* @__PURE__ */ flow(
  segments<PathPiece>,
  routeOfPieces,
);
