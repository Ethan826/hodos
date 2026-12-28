import type {
  InvalidRoute as RouteFault,
  NotARoute as RouteKindFault,
} from "../domain/invalid-route.ts";
import type { TaggedAs } from "../domain/is-tagged.ts";
import { isTagged } from "../domain/is-tagged.ts";
import type { NotAList } from "../domain/list.ts";
import type { ListRefusal } from "./coded-failure.ts";
import type {
  InvalidRoute,
  NoCommonPattern,
  NotAFunction,
  NotARoute,
  UnreadableRoute,
  UnwritableRoute,
} from "./coded-route-failure.ts";
import type { NotAFunction as ComparisonFault } from "./conversion-faults.ts";
import type {
  UnreadableRoute as UrlFault,
  UnwritableRoute as ValuesFault,
} from "./invalid-route-values.ts";
import { commonSegment, urlPath } from "./public-failure.ts";
import { readingFailures, writingFailures } from "./public-query-failure.ts";
import type { NoCommonPattern as PatternFault } from "./route-pattern.ts";

// Each function writes the public code of a fault. Fields tell most faults
// apart, as in `"index" in fault`. Where several faults have the same fields,
// a guard for the tag does it. Helpers name the variants they translate.

/** The value of a path parameter that its conversion refused. */
interface PathValue {
  readonly name: string;
  readonly expected: string;
}

const isNotARoute = /* @__PURE__ */ isTagged("NotARoute");
const isNotAList = /* @__PURE__ */ isTagged("NotAList");
const isNotAFunction = /* @__PURE__ */ isTagged("NotAFunction");
const isFragment = /* @__PURE__ */ isTagged("Fragment");
const isControlCharacter = /* @__PURE__ */ isTagged("ControlCharacter");
const isNotText = /* @__PURE__ */ isTagged("NotText");
const isUnknownParameter = /* @__PURE__ */ isTagged("UnknownParameter");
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
  fault: TaggedAs<RouteFault, "InvalidDescription" | "InvalidParameterName">,
): InvalidRoute => {
  const { part } = fault;
  return "position" in fault
    ? { code: "InvalidParameterName", part, position: fault.position }
    : { code: "InvalidDescription", part };
};

const fixedNameFailure = ({
  position,
  reason,
}: TaggedAs<RouteFault, "InvalidFixedName">): InvalidRoute => ({
  code: "InvalidFixedName",
  position,
  reason: commonSegment(reason),
});

/** Writes a fault about a parameter whose name is right. */
const nameFailure = (
  fault: TaggedAs<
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
  fault: TaggedAs<
    UrlFault,
    "Fragment" | "ControlCharacter" | "InvalidEncoding"
  >,
): UnreadableRoute => {
  const { index } = fault;
  if (isFragment(fault)) return { code: "Fragment", index };
  return isControlCharacter(fault)
    ? { code: "ControlCharacter", index }
    : { code: "InvalidEncoding", index };
};

/** Writes where a URL stopped matching. */
const mismatchFailure = (
  fault: TaggedAs<UrlFault, "NoMatch">,
): UnreadableRoute =>
  "position" in fault
    ? { code: "NoMatch", problem: fault.problem, position: fault.position }
    : { code: "NoMatch", problem: fault.problem };

/** Writes a fault of a URL that has no fields. */
const plainFailure = (
  fault: TaggedAs<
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
  fault: TaggedAs<ValuesFault, "InvalidValues" | "UndeclaredValue">,
): UnwritableRoute =>
  isUndeclared(fault)
    ? { code: "UndeclaredValue", part: fault.part, position: fault.position }
    : { code: "InvalidValues", part: fault.part };

/** Both directions write this one in the same way. */
const pathValueFailure = ({
  name,
  expected,
}: PathValue): PathValue & {
  readonly code: "InvalidPathValue";
} => ({ code: "InvalidPathValue", name, expected });

/** Writes that the text of a value is not a name that a URL can have. */
const pathNameFailure = ({
  name,
  reason,
}: Extract<ValuesFault, { readonly reason: unknown }>): UnwritableRoute => ({
  code: "InvalidPathValue",
  name,
  reason: commonSegment(reason),
});
