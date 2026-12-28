import {
  append,
  integer,
  list,
  param,
  route,
  safeAppend,
  safeParse,
  safeParseLenient,
  safePattern,
  safeRender,
  safeRoute,
  text,
  withTrailingSlash,
} from "../../src/facade/routes/index.ts";
import type { Refusal } from "./route-failures.ts";
import { refusal } from "./route-failures.ts";
import { callWith } from "./wrong-kinds.ts";

const user = route(["u", param("id", integer)]);
const named = route([param("name", text)]);

const names: ReadonlyArray<string> = ["u", ""];
const fixedName = (position: number) =>
  `Name ${String(position + 1)} of the path of the route `
  + "cannot be a name in a URL. ";
const notARoute = "The value is not a route of this copy of Hodos.";
const cloned: unknown = structuredClone(user);

const descriptions: ReadonlyArray<Refusal> = [
  refusal(
    callWith(safeRoute, "users"),
    { code: "InvalidDescription", part: "path" },
    "The path of the route is not a list of names and parameters.",
  ),
  refusal(
    callWith(safeRoute, [{ name: "id", as: integer, optional: true }]),
    { code: "InvalidDescription", part: "path" },
    "The path of the route is not a list of names and parameters.",
  ),
  refusal(
    callWith(safeRoute, [], []),
    { code: "InvalidDescription", part: "query" },
    "The query of the route is not a plain object of conversions.",
  ),
  refusal(
    () => safeRoute(names),
    {
      code: "InvalidFixedName",
      position: 1,
      reason: { code: "EmptySegment" },
    },
    fixedName(1) + "It is empty.",
  ),
  refusal(
    () => safeRoute(["\ud800"]),
    {
      code: "InvalidFixedName",
      position: 0,
      reason: { code: "UnpairedSurrogate", index: 0 },
    },
    fixedName(0) + "It has half of a surrogate pair at index 0.",
  ),
  refusal(
    () => safeRoute([param("a-b", text)]),
    { code: "InvalidParameterName", part: "path", position: 0 },
    "Name 1 of the path of the route cannot be the name of a " + "parameter.",
  ),
  refusal(
    callWith(safeRoute, [], { q: text, "7": text }),
    { code: "InvalidParameterName", part: "query", position: 0 },
    "Name 1 of the query of the route cannot be the name of a " + "parameter.",
  ),
  refusal(
    callWith(safeRoute, [], { q: 7 }),
    { code: "InvalidConversion", name: "q" },
    'The parameter "q" has something that is not a conversion, or a '
      + "conversion that was made from the wrong kind of values.",
  ),
  refusal(
    callWith(safeRoute, [{ name: "q", as: list(text) }]),
    { code: "MisplacedConversion", name: "q" },
    'The parameter "q" has a conversion that cannot be used there.',
  ),
  refusal(
    () => safeAppend(user, user),
    { code: "RepeatedName", name: "id" },
    'The parameter "id" is declared twice.',
  ),
  refusal(
    () => safeAppend(withTrailingSlash(user), named),
    { code: "EndsWithSlash" },
    "The first route ends with a slash, so no route can follow it.",
  ),
  refusal(
    () => safePattern(append(user, route(["a b"]))),
    { code: "NoCommonPattern" },
    "A fixed name of the route has a character that routers write in "
      + "different ways.",
  ),
];

/** Every function that takes a route and returns its failure. */
const strangers: ReadonlyArray<Refusal> = [
  callWith(safeAppend, cloned, user),
  callWith(safeAppend, user, cloned),
  callWith(safePattern, cloned),
  callWith(safeParse, cloned, "/u/7"),
  callWith(safeParseLenient, cloned, "/u/7"),
  callWith(safeRender, cloned, { path: { id: 7 } }),
].map(call => refusal(call, { code: "NotARoute" }, notARoute));

/** At least one refusal for each code of a description. */
export const descriptionRefusals = [...descriptions, ...strangers];
