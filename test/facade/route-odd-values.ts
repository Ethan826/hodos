import {
  integer,
  list,
  optional,
  param,
  route,
  text,
} from "../../src/facade/routes/index.ts";

// The values of the sweeps that pass the wrong kind of value to a function of
// the routes.

const user = route(["u", param("id", integer)], { q: optional(text) });

/** The longest array, with no item. A walk over it would not end. */
const longest: unknown = new Array(2 ** 32 - 1);

/** One value of each kind that a program without types can pass. */
export const odd: ReadonlyArray<unknown> = [
  ...[undefined, null, true, 0, -1, NaN, 7n, "", "/u/7", "a/b", "\ud800"],
  ...[Symbol("a"), () => 7, new Date(NaN), /a/u, new Error("a")],
  ...[[], [undefined], new Array(3), longest, [[]], [7]],
  ...[{}, { code: "Other" }, { code: "toString" }, { path: {}, query: {} }],
  ...[{ path: [], query: null }, { name: "id", as: 7 }, { name: Symbol("a") }],
  ...[
    { read: 7, write: 7 },
    { read: () => null, write: () => null },
  ],
  ...[{ __proto__: null }, { __proto__: user }, new Map(), new Set(["a"])],
  ...[structuredClone(user), structuredClone(integer), { ...user }],
  ...[{ ["__proto__"]: { path: [] } }, new Proxy({}, {})],
  ...[user, integer, list(text), param("id", text), route([])],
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
