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
 * if specified. Fixed names may have only `A-Z a-z 0-9 . _ ~ -`. Any other
 * character, such as the `:` of `"a:b"`, is refused, because each router
 * needs its own escape for it.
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
