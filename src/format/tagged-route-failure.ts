import { identity } from "../domain/flow.ts";
import { isList } from "../domain/list.ts";
import type {
  InvalidRoute,
  NoCommonPattern,
  NotARoute,
  RouteFailure as CodedFailure,
} from "./coded-route-failure.ts";
import type { ListRefusal } from "./coded-failure.ts";
import type {
  UnreadableRoute,
  UnwritableRoute,
} from "./invalid-route-values.ts";

/** Changes a value of any kind. */
type Change = (value: unknown) => unknown;

/** A property of a failure, with its name. */
type Field = readonly [name: string, value: unknown];

/**
 * Every failure of a route in an entry whose results have failures with a
 * `_tag`. Reading and writing a URL give those. What a function throws for a
 * wrong description has `code` in every entry, so those failures keep it here.
 */
export type RouteFailure =
  | UnreadableRoute
  | UnwritableRoute
  | InvalidRoute
  | NoCommonPattern
  | ListRefusal
  | NotARoute;

/**
 * Gives a failure with a `_tag` the form with a `code`, so that the sentences
 * about failures are written only once. For example,
 * `{ _tag: "Fragment", index: 2 }` becomes `{ code: "Fragment", index: 2 }`.
 * It also changes the failures inside `reason` and `failures`. A failure that
 * has a `code` already comes back equal, and so does a value of another kind.
 *
 * TypeScript compares the two signatures only loosely. The tests compare the
 * outcome with the failures of the main entry.
 */
export function codedFailure(failure: RouteFailure): CodedFailure;
/** Writes `code` for `_tag` in a value of any kind. */
export function codedFailure(failure: unknown): unknown {
  return codedRoute(failure);
}

const isRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

/** Writes `code` for `_tag`, and changes a failure inside with `inside`. */
const codedField =
  (inside: Change) =>
  ([name, value]: Field): Field => {
    switch (name) {
      case "_tag":
        return ["code", value];
      case "reason":
      case "failures":
        return [name, inside(value)];
      default:
        return [name, value];
    }
  };

const codedWith =
  (inside: Change): Change =>
  value =>
    isRecord(value)
      ? Object.fromEntries(Object.entries(value).map(codedField(inside)))
      : value;

/** A failure with no other inside, such as that of a name or a parameter. */
const codedInnermost = /* @__PURE__ */ codedWith(identity);

/** The failure of a path can have that of a name inside. */
const codedReason = /* @__PURE__ */ codedWith(codedInnermost);

/** `reason` is one failure, and `failures` is a list of them. */
const codedInside: Change = value =>
  isList(value) ? value.map(codedInnermost) : codedReason(value);

const codedRoute = /* @__PURE__ */ codedWith(codedInside);
