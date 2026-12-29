import type {
  RouteFailure,
  UnreadableParameter,
  UnwritableParameter,
  UnwritableRoute,
} from "./coded-route-failure.ts";
import { isObject } from "../domain/plain-object.ts";
import { isText } from "../domain/text.ts";
import { emptyText } from "./render.ts";
import {
  nameAt,
  numbered,
  quoted,
  sayName,
  sayPath,
} from "./name-sentences.ts";

/** The failures with some codes. */
type Coded<Code extends RouteFailure["code"]> = Extract<
  RouteFailure,
  { readonly code: Code }
>;

/** The failure of one parameter of a query, in either direction. */
type ParameterFailure = UnreadableParameter | UnwritableParameter;

/** What a conversion refused, with the place of an item of a list. */
interface Refused {
  readonly name: string;
  readonly expected: string;
  readonly position?: number;
}

/** The failures that say everything with their code. */
const plain = {
  NotARoute: "The value is not a route of this copy of Hodos.",
  NotAList: "The values to try are not a list.",
  NotAFunction: "The comparison is not a function.",
  NotText: "The URL is not a text.",
  UnknownParameter:
    "The URL has a query parameter that the route does not declare.",
  OtherSpelling: "The URL is not spelled as Hodos writes it.",
  EndsWithSlash:
    "The first route ends with a slash, so no route can follow it.",
  NoCommonPattern:
    "A fixed name of the route has a character that routers write in "
    + "different ways.",
};

/** The failures at an index of the URL. */
const indexed = {
  Fragment: 'The URL has a "#", and a route has no fragment.',
  ControlCharacter: "The URL has a control character, such as a new line.",
  InvalidEncoding: "The query has a broken escape or half of a surrogate pair.",
};

/** What a value is told that is no failure of this version. */
const unknownFailure =
  "This is not a failure that this version of Hodos knows.";

/** What a description needs in place of each part that was refused. */
const described = {
  path: "The path of the route is not a list of names and parameters.",
  query: "The query of the route is not a plain object of conversions.",
};

/** What is wrong with a parameter of a description, after its name. */
const misused = {
  InvalidConversion:
    "has something that is not a conversion, or a conversion that was made "
    + "from the wrong kind of values.",
  MisplacedConversion: "has a conversion that cannot be used there.",
  RepeatedName: "is declared twice.",
};

/** The words before and after the number of a name. */
const mismatched = {
  otherName: { start: "The URL differs from the route at", end: emptyText },
  tooShort: { start: "The URL ends before", end: " of the route" },
  tooLong: { start: "The route ends before", end: " of the URL" },
};

/** What the values need in place of each part that was refused. */
const valued = {
  values:
    'The values are not a plain object with only "path" and "query" in it.',
  path: "The values of the path are not a plain object.",
  query: "The values of the query are not a plain object.",
};

/**
 * Says in English why something about a route was refused, for a person who
 * reads a log. A sentence can change in any version, so a program should look
 * at `code` instead. A name that the route declares stands in quotes, and one
 * with a new line stays on one line. A refused name has only its place. A
 * sentence can repeat `.` or `..` from a URL, and anything the program's own
 * conversion put in `expected`.
 *
 * Names, items and values are counted from 1 in a sentence, and from 0 in the
 * `position` of the failure. An index of a character counts from 0 in both, as
 * in `text[index]`.
 *
 * A program without types can pass anything. For something that is not an
 * object, or has a `code` that this version does not know, the sentence says
 * that. An object with a known `code` must have the fields of that failure.
 */
export const describeFailure = (failure: RouteFailure): string =>
  isObject(failure) ? describeObjectFailure(failure) : unknownFailure;

const describeObjectFailure = (failure: RouteFailure): string => {
  const { code } = failure;
  if (isText(code) && isPlain(code)) return plain[code];
  switch (code) {
    case "Fragment":
    case "ControlCharacter":
    case "InvalidEncoding":
      return sayIndexed(code, failure.index);
    case "InvalidPath":
    case "InvalidPathValue":
      return sayPathFailure(failure);
    case "NoMatch":
      return sayMismatch(failure);
    case "InvalidQuery":
      return failure.failures.map(sayParameter).join(" ");
    case "InvalidValues":
    case "UndeclaredValue":
      return sayValues(failure);
    case "InvalidDescription":
    case "InvalidFixedName":
    case "InvalidParameterName":
      return sayDescription(failure);
    case "InvalidConversion":
    case "MisplacedConversion":
    case "RepeatedName":
      return sayMisused(failure.name, code);
    default:
      return unknownFailure;
  }
};

const isPlain = (code: string): code is keyof typeof plain =>
  Object.hasOwn(plain, code);

const sayIndexed = (code: keyof typeof indexed, index: number): string =>
  `${indexed[code]} It is at index ${String(index)}.`;

/** A path can be unreadable before any of its values are checked. */
const sayPathFailure = (failure: Coded<"InvalidPath" | "InvalidPathValue">) =>
  "name" in failure
    ? sayPathValue(failure)
    : "The path of the URL cannot be read. " + sayPath(failure.reason);

/** Says where a URL stopped matching. */
const sayMismatch = (failure: Coded<"NoMatch">): string => {
  if (!("position" in failure))
    return "Only one of the URL and the route has a slash at the end.";
  const { start, end } = mismatched[failure.problem];
  return `${start} ${numbered("name", failure.position)}${end}.`;
};

/** Says what is wrong with the description of a route. */
const sayDescription = (
  failure: Coded<
    "InvalidDescription" | "InvalidFixedName" | "InvalidParameterName"
  >,
): string => {
  if ("reason" in failure) return sayFixedName(failure);
  if ("position" in failure) return sayParameterName(failure);
  return described[failure.part];
};

const sayFixedName = ({ position, reason }: Coded<"InvalidFixedName">) =>
  `${nameAt(position)} of the path of the route cannot be a name in a URL. `
  + sayName(reason);

const sayParameterName = ({ position, part }: Coded<"InvalidParameterName">) =>
  `${nameAt(position)} of the ${part} of the route `
  + "cannot be the name of a parameter.";

const sayMisused = (name: string, code: keyof typeof misused) =>
  `The parameter ${quoted(name)} ${misused[code]}`;

/** Says what is wrong with the values that a program passed. */
const sayValues = (
  failure: Extract<UnwritableRoute, { readonly part: unknown }>,
): string =>
  "position" in failure
    ? `${numbered("Value", failure.position)} of the ${failure.part} `
      + "has a name that the route does not declare."
    : valued[failure.part];

const wrong = (subject: string, expected: string): string =>
  `${subject} is wrong. Expected ${expected}.`;

/** Says what is wrong with the value of one parameter of a path. */
const sayPathValue = (failure: Coded<"InvalidPathValue">): string => {
  const subject = `path parameter ${quoted(failure.name)}`;
  return "expected" in failure
    ? wrong("The " + subject, failure.expected)
    : `The value of the ${subject} cannot be a name in a URL. `
        + sayName(failure.reason);
};

/** Says what is wrong with one parameter of a query. */
const sayParameter = (failure: ParameterFailure): string => {
  const subject = `query parameter ${quoted(failure.name)}`;
  switch (failure.code) {
    case "MissingParameter":
      return `The ${subject} is missing.`;
    case "RepeatedParameter":
      return `The ${subject} occurs more than once.`;
    case "MissingValue":
      return `The ${subject} has no value.`;
    case "EmptyItem":
      return `${itemOf(failure.position, subject)} is empty.`;
    case "InvalidValue":
    case "UnwritableValue":
      return sayRefused(subject, failure);
  }
};

const itemOf = (position: number, subject: string): string =>
  `${numbered("Item", position)} of the ${subject}`;

/** Says what a conversion expected of a value, or of an item of a list. */
const sayRefused = (
  subject: string,
  { position, expected }: Refused,
): string =>
  position === undefined
    ? wrong("The " + subject, expected)
    : wrong(itemOf(position, subject), expected);
