import assert from "node:assert/strict";
import type { InvalidRoute } from "../../src/domain/invalid-route.ts";
import type { Result } from "../../src/domain/result.ts";
import type { AnyRoute } from "../../src/domain/route.ts";
import {
  closeRoute,
  describeRoute,
  isParameter,
  routeParts,
} from "../../src/domain/route.ts";
import { textOf } from "../../src/domain/segment.ts";

/** The value of a result that must be a success. */
export const successOf = <A>(result: Result<A, unknown>): A => {
  assert.ok("success" in result, JSON.stringify(result));
  return result.success;
};

/** The reason of a result that must be a failure. */
export const failureOf = <E>(result: Result<unknown, E>): E => {
  assert.ok("failure" in result, JSON.stringify(result));
  return result.failure;
};

/** Makes a route from a description that must be right. */
export const routeOf = (path: unknown, query: unknown = {}): AnyRoute =>
  successOf(describeRoute(path, query));

/** The same with a slash at the end. */
export const closedRouteOf = (path: unknown, query: unknown = {}): AnyRoute =>
  closeRoute(routeOf(path, query));

/** A list whose iterator is not a function, so `[...list]` would throw. */
export const withoutIterator = (
  items: ReadonlyArray<unknown>,
): ReadonlyArray<unknown> =>
  Object.assign([...items], { [Symbol.iterator]: undefined });

/** A result with the parts of its route, which can be compared. */
export const shown = (result: Result<AnyRoute, InvalidRoute>) =>
  "success" in result ? routeParts(result.success) : result.failure;

/** The names of a route's path, with a colon before each parameter. */
export const namesOf = (route: AnyRoute): ReadonlyArray<string> =>
  routeParts(route).path.map(piece =>
    isParameter(piece) ? ":" + piece.name : textOf(piece.fixed),
  );
