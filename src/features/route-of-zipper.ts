import { flow } from "../domain/flow.ts";
import type { InvalidRoute } from "../domain/invalid-route.ts";
import type { Result } from "../domain/result.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import type { AnyRoute } from "../domain/route.ts";
import { routeOfPieces } from "../domain/route.ts";
import type { Zipper } from "../domain/zipper.ts";
import { segments } from "../domain/zipper.ts";

/** Makes the route from the top of a tree of routes to the focus. */
export const routeAt: (
  zipper: Zipper<PathPiece, unknown>,
) => Result<AnyRoute, InvalidRoute> = /* @__PURE__ */ flow(
  segments<PathPiece>,
  routeOfPieces,
);
