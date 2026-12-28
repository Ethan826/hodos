import type {
  InvalidRoute as RouteFault,
  NotARoute as RouteKindFault,
} from "../domain/invalid-route.ts";
import { isTagged } from "../domain/is-tagged.ts";
import type { NotAList } from "../domain/list.ts";
import type { ListRefusal } from "./coded-failure.ts";
import type {
  InvalidRoute,
  NoCommonPattern,
  NotAFunction,
  NotARoute,
  UnreadableParameter,
  UnreadableRoute,
  UnwritableParameter,
  UnwritableRoute,
} from "./coded-route-failure.ts";
import type { NotAFunction as ComparisonFault } from "./conversion-faults.ts";
import type {
  UnreadableParameter as ReadFault,
  UnreadableRoute as UrlFault,
  UnwritableParameter as WriteFault,
  UnwritableRoute as ValuesFault,
} from "./invalid-route-values.ts";
import { commonSegment, urlPath } from "./public-failure.ts";
import type { NoCommonPattern as PatternFault } from "./route-pattern.ts";

// Each function writes the public code of a fault. Fields tell most faults
// apart, as in `"index" in fault`. Where several faults have the same fields,
// a guard for the tag does it. The last line of a private function writes the
// one fault that is left. A new fault of the core does not compile until then.

/** The faults with some tags. */
type Only<Fault, Tag extends string> = Extract<Fault, { readonly _tag: Tag }>;

/** The value of a path parameter that its conversion refused. */
interface PathValue {
  readonly name: string;
  readonly expected: string;
}

/** A value of a query parameter that its conversion refused. */
type RefusedValue =
  Only<ReadFault, "InvalidValue"> | Only<WriteFault, "UnwritableValue">;

const isNotARoute = /* @__PURE__ */ isTagged("NotARoute");
const isNotAList = /* @__PURE__ */ isTagged("NotAList");
const isNotAFunction = /* @__PURE__ */ isTagged("NotAFunction");
const isFragment = /* @__PURE__ */ isTagged("Fragment");
const isControlCharacter = /* @__PURE__ */ isTagged("ControlCharacter");
const isNotText = /* @__PURE__ */ isTagged("NotText");
const isUnknownParameter = /* @__PURE__ */ isTagged("UnknownParameter");
const isMissingParameter = /* @__PURE__ */ isTagged("MissingParameter");
const isInvalidConversion = /* @__PURE__ */ isTagged("InvalidConversion");
const isMisplaced = /* @__PURE__ */ isTagged("MisplacedConversion");
const isUndeclared = /* @__PURE__ */ isTagged("UndeclaredValue");

/** Writes why a description was refused. */
export const routeFailure = (fault: RouteFault): InvalidRoute => {
  if ("part" in fault) return placeFailure(fault);
  if ("reason" in fault) return fixedNameFailure(fault);
  return "name" in fault ? nameFailure(fault) : { code: "EndsWithSlash" };
};

/** Writes that a value is not a route. */
export const notARouteFailure = (): NotARoute => ({ code: "NotARoute" });

/** Writes why two routes were not joined. */
export const joinFailure = (
  fault: RouteFault | RouteKindFault,
): InvalidRoute | NotARoute =>
  isNotARoute(fault) ? notARouteFailure() : routeFailure(fault);

/** Writes why a conversion was not tried on some values. */
export const trialFailure = (
  fault: RouteFault | NotAList | ComparisonFault,
): InvalidRoute | ListRefusal | NotAFunction => {
  if (isNotAList(fault)) return { code: "NotAList" };
  return isNotAFunction(fault) ? { code: "NotAFunction" } : routeFailure(fault);
};

/** Writes why a URL was not read. */
export const urlFailure = (fault: UrlFault): UnreadableRoute => {
  if ("index" in fault) return indexedFailure(fault);
  if ("reason" in fault)
    return { code: "InvalidPath", reason: urlPath(fault.reason) };
  if ("failures" in fault) return readingFailures(fault);
  if ("problem" in fault) return mismatchFailure(fault);
  return "name" in fault ? pathValueFailure(fault) : plainFailure(fault);
};

/** Writes why values were not written. */
export const valuesFailure = (fault: ValuesFault): UnwritableRoute => {
  if ("failures" in fault) return writingFailures(fault);
  if ("part" in fault) return partFailure(fault);
  if ("reason" in fault) return pathNameFailure(fault);
  return "name" in fault ? pathValueFailure(fault) : notARouteFailure();
};

/** Writes why a route has no pattern for a router. */
export const patternFailure = (
  fault: PatternFault | RouteKindFault,
): NoCommonPattern | NotARoute =>
  isNotARoute(fault) ? notARouteFailure() : { code: "NoCommonPattern" };

/** Writes a fault of one half of a description. */
const placeFailure = (
  fault: Only<RouteFault, "InvalidDescription" | "InvalidParameterName">,
): InvalidRoute => {
  const { part } = fault;
  return "position" in fault
    ? { code: "InvalidParameterName", part, position: fault.position }
    : { code: "InvalidDescription", part };
};

const fixedNameFailure = ({
  position,
  reason,
}: Only<RouteFault, "InvalidFixedName">): InvalidRoute => ({
  code: "InvalidFixedName",
  position,
  reason: commonSegment(reason),
});

/** Writes a fault about a parameter whose name is right. */
const nameFailure = (
  fault: Only<
    RouteFault,
    "InvalidConversion" | "MisplacedConversion" | "RepeatedName"
  >,
): InvalidRoute => {
  const { name } = fault;
  if (isInvalidConversion(fault)) return { code: "InvalidConversion", name };
  return isMisplaced(fault)
    ? { code: "MisplacedConversion", name }
    : { code: "RepeatedName", name };
};

/** Writes a fault at an index of the URL. */
const indexedFailure = (
  fault: Only<UrlFault, "Fragment" | "ControlCharacter" | "InvalidEncoding">,
): UnreadableRoute => {
  const { index } = fault;
  if (isFragment(fault)) return { code: "Fragment", index };
  return isControlCharacter(fault)
    ? { code: "ControlCharacter", index }
    : { code: "InvalidEncoding", index };
};

/** Writes where a URL stopped matching. */
const mismatchFailure = (fault: Only<UrlFault, "NoMatch">): UnreadableRoute =>
  "position" in fault
    ? { code: "NoMatch", problem: fault.problem, position: fault.position }
    : { code: "NoMatch", problem: fault.problem };

/** Writes a fault of a URL that has no fields. */
const plainFailure = (
  fault: Only<
    UrlFault,
    "NotARoute" | "NotText" | "UnknownParameter" | "OtherSpelling"
  >,
): UnreadableRoute => {
  if (isNotARoute(fault)) return notARouteFailure();
  if (isNotText(fault)) return { code: "NotText" };
  return isUnknownParameter(fault)
    ? { code: "UnknownParameter" }
    : { code: "OtherSpelling" };
};

/** Writes a fault of one half of the values, or of both together. */
const partFailure = (
  fault: Only<ValuesFault, "InvalidValues" | "UndeclaredValue">,
): UnwritableRoute =>
  isUndeclared(fault)
    ? { code: "UndeclaredValue", part: fault.part, position: fault.position }
    : { code: "InvalidValues", part: fault.part };

/** Both directions write this one in the same way. */
const pathValueFailure = ({ name, expected }: PathValue) =>
  ({ code: "InvalidPathValue", name, expected }) as const;

/** Writes that the text of a value is not a name that a URL can have. */
const pathNameFailure = ({
  name,
  reason,
}: Extract<ValuesFault, { readonly reason: unknown }>): UnwritableRoute => ({
  code: "InvalidPathValue",
  name,
  reason: commonSegment(reason),
});

/** Writes the fault of each parameter that was not read. */
const readingFailures = ({
  failures: [first, ...others],
}: Only<UrlFault, "InvalidQuery">): UnreadableRoute => ({
  code: "InvalidQuery",
  failures: [readFailure(first), ...others.map(readFailure)],
});

/** Writes the fault of each parameter that was not written. */
const writingFailures = ({
  failures: [first, ...others],
}: Only<ValuesFault, "InvalidQuery">): UnwritableRoute => ({
  code: "InvalidQuery",
  failures: [writeFailure(first), ...others.map(writeFailure)],
});

const readFailure = (fault: ReadFault): UnreadableParameter => {
  if ("expected" in fault)
    return { code: "InvalidValue", ...refusedValue(fault) };
  if ("position" in fault) return emptyItem(fault);
  return parameterFailure(fault);
};

/** Writes a fault about how often a parameter occurs. */
const parameterFailure = (
  fault: Only<ReadFault, "MissingParameter" | "RepeatedParameter">,
): UnreadableParameter => {
  const { name } = fault;
  return isMissingParameter(fault)
    ? { code: "MissingParameter", name }
    : { code: "RepeatedParameter", name };
};

const writeFailure = (fault: WriteFault): UnwritableParameter => {
  if ("expected" in fault)
    return { code: "UnwritableValue", ...refusedValue(fault) };
  return "position" in fault ? emptyItem(fault) : missingValue(fault);
};

const missingValue = ({
  name,
}: Only<WriteFault, "MissingValue">): UnwritableParameter => ({
  code: "MissingValue",
  name,
});

/** Only the fault of an item of a list has a position. */
const refusedValue = (fault: RefusedValue) => {
  const { name, expected } = fault;
  return "position" in fault
    ? { name, position: fault.position, expected }
    : { name, expected };
};

const emptyItem = ({
  name,
  position,
}: Only<ReadFault | WriteFault, "EmptyItem">) =>
  ({ code: "EmptyItem", name, position }) as const;
