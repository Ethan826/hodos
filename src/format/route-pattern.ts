import type { Result } from "../domain/result.ts";
import { fail, flatMap, succeed } from "../domain/result.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import { pipe } from "../domain/flow.ts";
import type { NotARoute } from "../domain/invalid-route.ts";
import type { AnyRoute } from "../domain/route.ts";
import { checkRoute, isParameter, routeParts } from "../domain/route.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import { textOf } from "../domain/segment.ts";
import { emptyText } from "./render.ts";

/** The route has a fixed name that the routers write in different ways. */
export type NoCommonPattern = TaggedUnion<{ NoCommonPattern: object }>;

/**
 * ASCII letters, digits and `._~-` work as literal characters in all six
 * routers tested in the typed routes design.
 * @see docs/plans/2026-12-25-routes-design.md, decision 13
 */
const common = /^[A-Za-z0-9._~-]*$/u;

/**
 * Gives a route pattern such as `/users/:user_id`, with the trailing slash
 * if specified. Fixed names must use the common literal characters.
 * A fixed name like `"a:b"` would need a router-specific escape.
 */
export const patternOf: (
  route: AnyRoute,
) => Result<string, NoCommonPattern | NotARoute> = route =>
  pipe(checkRoute(route), flatMap(writePattern));

const writePattern = (route: AnyRoute): Result<string, NoCommonPattern> => {
  const { path, hasTrailingSlash } = routeParts(route);
  if (!path.every(isCommon)) return fail({ _tag: "NoCommonPattern" });
  const end = hasTrailingSlash ? "/" : emptyText;
  return succeed("/" + path.map(pieceOf).join("/") + end);
};

const pieceOf = (piece: PathPiece): string =>
  isParameter(piece) ? ":" + piece.name : textOf(piece.fixed);

const isCommon = (piece: PathPiece): boolean =>
  isParameter(piece) || common.test(textOf(piece.fixed));
