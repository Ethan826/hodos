import {
  integer,
  list,
  optional,
  param,
  route,
  text,
} from "../../src/facade/routes/index.ts";
import { strangers } from "./wrong-kinds.ts";

// The values of the sweeps that pass the wrong kind of value to a function of
// the routes.

const user = route(["u", param("id", integer)], { q: optional(text) });

/**
 * One value of each kind that the functions of the routes give or take, and
 * others that only look like one. A finding of the matrix gate shows the key.
 */
export const routeValues = {
  route: user,
  "route without names": route([]),
  "cloned route": structuredClone(user),
  conversion: integer,
  "cloned conversion": structuredClone(integer),
  "conversion of a list": list(text),
  "optional conversion": optional(text),
  parameter: param("id", text),
  "functions that are none": { read: 7, write: 7 },
  "a reader alone": { read: () => null },
  "a writer alone": { write: () => null },
  "values with no names": { path: {}, query: {} },
  "values of the wrong kind": { path: [], query: null },
  failure: { code: "Other" },
};

/** The longest array, with no item. A walk over it would not end. */
const longest: unknown = new Array(2 ** 32 - 1);

/**
 * Values of every kind that a program without types can pass: those that no
 * path function takes, and more that matter for a route.
 */
export const odd: ReadonlyArray<unknown> = [
  ...strangers,
  ...[-1, "/u/7", "/u/7?x=1", "\ud800", new Date(NaN), /a/u, new Error("a")],
  ...[[undefined], new Array(3), longest, [[]], [7]],
  ...[{ code: "toString" }, { name: "id", as: 7 }, { name: Symbol("a") }],
  ...[{ read: () => null, write: () => null }, new Set(["a"])],
  ...[{ __proto__: user }, { ...user }, new Proxy({}, {})],
  ...[{ ["__proto__"]: { path: [] } }],
  ...Object.values(routeValues),
];

/** Every list of arguments: none, one odd value, and one beside right ones. */
export const argumentsOf = (
  value: unknown,
): ReadonlyArray<ReadonlyArray<unknown>> => [
  [value],
  ...odd.map(other => [value, other]),
  [user, value],
  [user, value, value],
  [["u"], value],
  [["u", { name: "id", as: value }]],
  [["u"], { q: value }],
  [user, { path: { id: value } }],
  [user, { path: { id: 7 }, query: { q: value } }],
  [integer, value],
];
