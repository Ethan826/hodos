import type { Result } from "../domain/result.ts";
import { fail, succeed } from "../domain/result.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import type { AnyRoute, PathPiece } from "../domain/route.ts";
import { isParameter, routeParts } from "../domain/route.ts";
import { textOf } from "../domain/segment.ts";
import { emptyText } from "./render.ts";

/** The route has a fixed name that the routers write in different ways. */
export type NoCommonPattern = TaggedUnion<{ NoCommonPattern: object }>;

/** The common set of literal characters is ASCII letters, digits and `._~-`. */
const common = /^[A-Za-z0-9._~-]*$/u;

const pieceOf = (piece: PathPiece): string =>
  isParameter(piece) ? ":" + piece.name : textOf(piece.fixed);

const isCommon = (piece: PathPiece): boolean =>
  isParameter(piece) || common.test(textOf(piece.fixed));

/**
 * Gives a route pattern such as `/users/:user_id`, with the trailing slash
 * if specified. Fixed names must use the common literal characters.
 * A fixed name like `"a:b"` would need a router-specific escape.
 */
export const patternOf = (route: AnyRoute): Result<string, NoCommonPattern> => {
  const { path, hasTrailingSlash } = routeParts(route);
  if (!path.every(isCommon)) return fail({ _tag: "NoCommonPattern" });
  const end = hasTrailingSlash ? "/" : emptyText;
  return succeed("/" + path.map(pieceOf).join("/") + end);
};
