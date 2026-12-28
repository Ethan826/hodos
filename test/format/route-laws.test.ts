import assert from "node:assert/strict";
import { test } from "node:test";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import type {
  InvalidRoute,
  NotARoute,
} from "../../src/domain/invalid-route.ts";
import { pipe } from "../../src/domain/flow.ts";
import type { Result } from "../../src/domain/result.ts";
import { flatMap } from "../../src/domain/result.ts";
import type { AnyRoute } from "../../src/domain/route.ts";
import { joinRoutes, routeParts } from "../../src/domain/route.ts";
import { integer, text } from "../../src/format/conversions.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { closedRouteOf, routeOf, shown, successOf } from "./route-fixtures.ts";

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

type Joined = Result<AnyRoute, InvalidRoute | NotARoute>;

const joinAfter =
  (first: AnyRoute) =>
  (second: AnyRoute): Joined =>
    joinRoutes(first, second);
const joinBefore =
  (second: AnyRoute) =>
  (first: AnyRoute): Joined =>
    joinRoutes(first, second);

await test("joining groups either way, refusals included", () => {
  // One grouping can find `RepeatedName` first and the other `EndsWithSlash`,
  // so the law compares that both refuse, and not the reasons.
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

await test("a joined route writes both paths, and then both queries", () => {
  const first = routeOf(["u", { name: "id", as: integer }], {
    z: text,
    b: optionalText,
  });
  const second = closedRouteOf(["r", { name: "tab", as: text }], {
    a: texts,
    y: text,
  });
  const values = {
    path: { tab: "t", id: 7 },
    query: { a: ["1", "2"], b: "3", y: "4", z: "5" },
  };
  const joined = successOf(joinRoutes(first, second));
  const url = "/u/7/r/t/?z=5&b=3&a=1&a=2&y=4";
  assert.equal(successOf(renderRoute(joined, values)), url);
});
