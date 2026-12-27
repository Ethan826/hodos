import { types } from "node:util";
import type { Target } from "../../src/facade/index.ts";
import { posix } from "../../src/facade/index.ts";
import type { Kind } from "../../test/facade/wrong-kinds.ts";
import { samples } from "../../test/facade/wrong-kinds.ts";
import { listParameter, parameter } from "./untyped-calls.fixtures.ts";
import type { Parameter } from "./untyped-trials.fixtures.ts";

export const never = (): boolean => false;
const isText = (value: unknown): boolean => typeof value === "string";
export const isOneOf =
  (rights: ReadonlyArray<unknown>) =>
  (value: unknown): boolean =>
    rights.includes(value);

const extension = posix.extension("json");
export const text = parameter("text", "a", ["NotText"], isText);
export const suffix = parameter("text", "json", ["NotText"], isText);
export const added = parameter(
  "extension",
  extension,
  ["NotAnExtension"],
  value => {
    return typeof value === "object" && value !== null && isExtension(value);
  },
);

/** Whether `withExtension` takes the value, which has the private key. */
const isExtension = (value: object): boolean =>
  Object.getOwnPropertySymbols(value).some(
    key => key.description === "hodos/Extension",
  );

/** An array with an item at every index. */
export const isWholeList = (value: unknown): boolean =>
  Array.isArray(value) && Object.keys(value).length === value.length;

/** What `combineAll` goes through: a whole list or another iterable object. */
export const isCollection = (value: unknown): boolean =>
  Array.isArray(value)
    ? isWholeList(value)
    : typeof value === "object"
      && value !== null
      && !types.isStringObject(value)
      && Symbol.iterator in value;

/**
 * A list of texts. `["a"]` and `[]` are right, and both are made anew, so a
 * comparison by identity cannot find them.
 */
const isTextList = (value: unknown): boolean =>
  Array.isArray(value)
  && !(1 in value)
  && value.length < 2
  && value.every(isText);
export const texts = listParameter(
  "texts",
  ["a"],
  { isList: isWholeList, itemCode: "InvalidName" },
  isTextList,
);

/** The paths of the given kinds. A field that is left out can be any. */
const pathsOf = (needed: Partial<Kind>): ReadonlyArray<object> => {
  const fits = ({ kind }: (typeof samples)[number]) =>
    (needed.target ?? kind.target) === kind.target
    && (needed.anchor ?? kind.anchor) === kind.anchor
    && (needed.endpoint ?? kind.endpoint) === kind.endpoint;
  return samples.filter(fits).map(({ path }) => path);
};

/**
 * A path of a kind, as the argument of the given name. The right one is
 * relative if it can be, because both path services can write that.
 */
export const path = (name: string, needed: Partial<Kind>): Parameter => {
  const rights = pathsOf(needed);
  const [relative] = pathsOf({ anchor: "rel", ...needed });
  return parameter(name, relative, ["NotAPath"], isOneOf(rights));
};

export const isEmptyList = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 0;

export const wordsOf = (target: Target): readonly [string, string] =>
  target === "url" ? ["trailingSlash", "noTrailingSlash"] : ["dir", "file"];

export const anchor = parameter(
  "anchor",
  "rel",
  ["WrongAnchor"],
  isOneOf(["abs", "rel"]),
);
export const endpointOf = (target: Target): Parameter => {
  const words = wordsOf(target);
  return parameter("endpoint", words[1], ["WrongEndpoint"], isOneOf(words));
};

export const server = parameter("server", "server", ["InvalidServer"], never);
export const shareName = parameter("name", "docs", ["InvalidShareName"], never);
export const letter = parameter("letter", "C", ["InvalidRoot"], never);

export const directoryPath = (name: string, target: Target): Parameter =>
  path(name, { target, anchor: "rel", endpoint: wordsOf(target)[0] });

/** An empty list or `Map` has no item that could be wrong. */
export const isEmptyIterable = (value: unknown): boolean =>
  isEmptyList(value) || (types.isMap(value) && value.size === 0);
