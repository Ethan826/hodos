import assert from "node:assert/strict";
import { test } from "node:test";
import { list, optional } from "../../src/domain/conversion.ts";
import type { InvalidRoute } from "../../src/domain/invalid-route.ts";
import { pipe } from "../../src/domain/flow.ts";
import type { Result } from "../../src/domain/result.ts";
import { flatMap } from "../../src/domain/result.ts";
import type { AnyRoute } from "../../src/domain/route.ts";
import { joinRoutes, routeParts } from "../../src/domain/route.ts";
import { integer, text } from "../../src/format/conversions.ts";
import { closedRouteOf, routeOf, shown } from "./route-fixtures.ts";

const optionalText = optional(text);
const texts = optional(list(text));

/** Small routes of every kind, with names that some of them share. */
const routes: ReadonlyArray<AnyRoute> = [
  routeOf([]),
  ...["x", "y", "z"].flatMap(name => [
    routeOf([name]),
    routeOf([{ name, as: text }]),
    routeOf([{ name, as: integer }], { [name]: optionalText }),
    closedRouteOf([name], { [name]: text }),
    routeOf([], { [name]: texts }),
  ]),
];

type Joined = Result<AnyRoute, InvalidRoute>;

const joinAfter =
  (first: AnyRoute) =>
  (second: AnyRoute): Joined =>
    joinRoutes(first, second);
const joinBefore =
  (second: AnyRoute) =>
  (first: AnyRoute): Joined =>
    joinRoutes(first, second);

await test("joining groups either way, refusals included", () => {
  // Two groupings can refuse for two reasons, so only the refusal is compared.
  const outcome = (result: Joined) =>
    "success" in result ? routeParts(result.success) : "refused";
  for (const a of routes) {
    for (const b of routes) {
      for (const c of routes) {
        const left = pipe(joinRoutes(a, b), flatMap(joinBefore(c)));
        const right = pipe(joinRoutes(b, c), flatMap(joinAfter(a)));
        assert.deepEqual(outcome(left), outcome(right));
      }
    }
  }
});

await test("the route with no names changes nothing", () => {
  const empty = routeOf([]);
  for (const route of routes) {
    assert.deepEqual(shown(joinRoutes(empty, route)), routeParts(route));
    const { hasTrailingSlash } = routeParts(route);
    const expected = hasTrailingSlash
      ? { _tag: "EndsWithSlash" }
      : routeParts(route);
    assert.deepEqual(shown(joinRoutes(route, empty)), expected);
  }
});
