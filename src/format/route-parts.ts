import { flow } from "../domain/flow.ts";
import type { NotARoute } from "../domain/invalid-route.ts";
import type { Result } from "../domain/result.ts";
import { map } from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { checkRoute, isParameter, routeParts } from "../domain/route.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import { textOf } from "../domain/segment.ts";

/** One name of a route's path: a fixed one, or that of a parameter. */
export interface RoutePart {
  readonly kind: "fixed" | "parameter";
  readonly name: string;
}

/** What `parts` says about a route. */
export interface RouteParts {
  /** The names of the path, in order. A fixed name is not escaped. */
  readonly path: ReadonlyArray<RoutePart>;
  /** It is `false` for the route `/`, which has no name before its slash. */
  readonly hasTrailingSlash: boolean;
}

const partOf = (piece: PathPiece): RoutePart =>
  isParameter(piece)
    ? { kind: "parameter", name: piece.name }
    : { kind: "fixed", name: textOf(piece.fixed) };

const plainParts = (route: AnyRoute): RouteParts => {
  const { path, hasTrailingSlash } = routeParts(route);
  return { path: path.map(partOf), hasTrailingSlash };
};

/** Gives the names of a route's path and its end as plain data. */
export const partsOfRoute: (route: AnyRoute) => Result<RouteParts, NotARoute> =
  /* @__PURE__ */ flow(checkRoute<AnyRoute>, map(plainParts));
