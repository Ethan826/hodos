import type { Result } from "../domain/result.ts";
import { fail, succeed } from "../domain/result.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import type { AnyRoute, PathPiece } from "../domain/route.ts";
import { isParameter, routeParts } from "../domain/route.ts";
import { textOf } from "../domain/segment.ts";

/** The route has a fixed name that the routers write in different ways. */
export type NoCommonPattern = TaggedUnion<{ NoCommonPattern: object }>;

/** The characters that mean themselves in every router's patterns. */
const common = /^[A-Za-z0-9._~-]*$/u;

const pieceOf = (piece: PathPiece): string =>
  isParameter(piece) ? ":" + piece.name : textOf(piece.fixed);

const isCommon = (piece: PathPiece): boolean =>
  isParameter(piece) || common.test(textOf(piece.fixed));

/** The pattern of a route for a router, such as `/users/:user_id`. */
export const patternOf = (route: AnyRoute): Result<string, NoCommonPattern> => {
  const { path, hasTrailingSlash } = routeParts(route);
  const end = hasTrailingSlash ? "/" : "";
  return path.every(isCommon)
    ? succeed("/" + path.map(pieceOf).join("/") + end)
    : fail({ _tag: "NoCommonPattern" });
};
