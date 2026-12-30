import type { AnyConversion } from "../../src/facade/routes/index.ts";
import { integer, param, route } from "../../src/facade/routes/index.ts";
import { routeValues } from "../../test/facade/route-odd-values.ts";
import { parameter } from "./untyped-calls.fixtures.ts";
import {
  isEmptyList,
  isOneOf,
  never,
  text,
} from "./untyped-parameters.fixtures.ts";
import type { Parameter } from "./untyped-trials.fixtures.ts";

// The arguments of the functions for routes, with the codes of each refusal.

const page = routeValues.route;
const list = routeValues["conversion of a list"];
const optional = routeValues["optional conversion"];
const isRoute = isOneOf([page, routeValues["route without names"]]);

const routeAs = (name: string, right: unknown) =>
  parameter(name, right, ["NotARoute"], isRoute);
export const described = routeAs("route", page);
export const url: Parameter = { ...text, name: "url", right: "/u/7" };
const conversions = [integer, list, optional];

/** An argument that is a conversion, with the two ways to be wrong. */
interface ConversionArgument {
  /** Anything that is no conversion. */
  readonly kind: Parameter;
  /** A conversion that has no place there, such as a list inside a list. */
  readonly place: Parameter;
}

/** A conversion where only some of the three in the list have a place. */
const conversionAs = (
  name: string,
  ...rights: ReadonlyArray<AnyConversion>
): ConversionArgument => {
  const isConversion = isOneOf(conversions);
  const hasPlace = isOneOf(rights);
  return {
    kind: parameter(name, integer, ["InvalidConversion"], isConversion),
    place: parameter(
      name,
      integer,
      ["MisplacedConversion"],
      value => !isConversion(value) || hasPlace(value),
    ),
  };
};

/** The two functions of a program's own conversion. */
export const functions = parameter(
  "functions",
  { read: (data: unknown) => ({ success: true, data }), write: Number },
  ["InvalidConversion"],
  never,
);

const isPlain = (value: object): boolean => {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const isEmptyObject = (value: unknown): boolean =>
  typeof value === "object"
  && value !== null
  && isPlain(value)
  && Reflect.ownKeys(value).length === 0;

/** The route `/` has no values, so each refusal can have only one code. */
export const root = routeAs("route", routeValues["route without names"]);
export const values = parameter(
  "values",
  {},
  ["InvalidValues"],
  value =>
    isEmptyObject(value) || value === routeValues["values with no names"],
);

/** `{}` describes a query with no parameters, and so does leaving it out. */
const isEmptyQuery = (value: unknown): boolean =>
  value === undefined || isEmptyObject(value);

const isOneName = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 1 && value[0] === "a";
export const path = parameter(
  "path",
  ["u", param("id", integer)],
  ["InvalidDescription"],
  value => isEmptyList(value) || isOneName(value),
);
export const query = parameter(
  "query",
  { q: integer },
  ["InvalidDescription", "InvalidParameterName", "InvalidConversion"],
  isEmptyQuery,
);

export const parameterName = parameter(
  "name",
  "id",
  ["InvalidDescription", "InvalidParameterName"],
  never,
);

const isFullList = (value: unknown): boolean =>
  Array.isArray(value) && Object.keys(value).length === value.length;
export const tried = parameter("values", [7], ["NotAList"], isFullList);

/** The comparison of two values, which a program can leave out. */
export const comparison = parameter(
  "comparison",
  Object.is,
  ["NotAFunction"],
  value => value === undefined || typeof value === "function",
);

export const choice = parameter(
  "choice",
  "a",
  ["InvalidConversion"],
  text.isRight,
);

export const failure = parameter(
  "failure",
  { code: "NotARoute" },
  ["NotAFailure"],
  never,
);

export const item = conversionAs("item", integer);
export const inner = conversionAs("inner", integer, list);
export const wrapped = conversionAs("inner", integer);
export const first = conversionAs("first", integer);
export const other = conversionAs("second", integer);
export const as = conversionAs("as", integer);
export const checked = conversionAs("conversion", ...conversions);

export const second = routeAs("second", route(["edit"]));
