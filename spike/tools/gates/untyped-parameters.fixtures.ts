import { types } from "node:util";
import type { Target } from "../../src/facade/index.ts";
import { posix } from "../../src/facade/index.ts";
import type { Kind } from "../../test/facade/wrong-kinds.ts";
import { samples } from "../../test/facade/wrong-kinds.ts";
import { listParameter, parameter } from "./untyped-calls.fixtures.ts";
import type { Parameter } from "./untyped-trials.fixtures.ts";

/** Tests every supplied value as a wrong argument. */
export const never = (): boolean => false;
const isText = (value: unknown): boolean => typeof value === "string";
/** Recognizes arguments from the given list of valid values. */
export const isOneOf =
  (rights: ReadonlyArray<unknown>) =>
  (value: unknown): boolean =>
    rights.includes(value);

const extension = posix.extension("json");
/** A text argument for a name or path reader. */
export const text = parameter("text", "a", ["NotText"], isText);
/** A text argument for an extension reader. */
export const suffix = parameter("text", "json", ["NotText"], isText);
const isExtensionKey = (key: symbol): boolean =>
  key.description === "hodos/Extension";

/** Whether `withExtension` takes the value, which has the private key. */
const isExtension = (value: unknown): boolean =>
  typeof value === "object"
  && value !== null
  && Object.getOwnPropertySymbols(value).some(isExtensionKey);

/** A checked extension passed to `withExtension`. */
export const added = parameter(
  "extension",
  extension,
  ["NotAnExtension"],
  isExtension,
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
/** The list of strings passed to `directoryFrom`. */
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

/** Whether the value is an array with no items to check. */
export const isEmptyList = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 0;

/** The directory and file endpoints, in that order, for a target. */
export const wordsOf = (target: Target): readonly [string, string] =>
  target === "url" ? ["trailingSlash", "noTrailingSlash"] : ["dir", "file"];

/** The starting point passed to a reader, absolute or relative. */
export const anchor = parameter(
  "anchor",
  "rel",
  ["WrongAnchor"],
  isOneOf(["abs", "rel"]),
);
/** The ending point passed to a reader, using the words of its target. */
export const endpointOf = (target: Target): Parameter => {
  const words = wordsOf(target);
  return parameter("endpoint", words[1], ["WrongEndpoint"], isOneOf(words));
};

/** The server argument of a Windows share. */
export const server = parameter("server", "server", ["InvalidServer"], never);
/** The folder name argument of a Windows share. */
export const shareName = parameter("name", "docs", ["InvalidShareName"], never);
/** The uppercase ASCII letter of a Windows drive. */
export const letter = parameter("letter", "C", ["InvalidRoot"], never);

/** A relative directory of the target, as required by its reducer. */
export const directoryPath = (name: string, target: Target): Parameter =>
  path(name, { target, anchor: "rel", endpoint: wordsOf(target)[0] });

/** An empty list or `Map` has no item that could be wrong. */
export const isEmptyIterable = (value: unknown): boolean =>
  isEmptyList(value) || (types.isMap(value) && value.size === 0);
