import { identity } from "../domain/flow.ts";
import type { InvalidSegment } from "../domain/invalid-segment.ts";
import { isList } from "../domain/list.ts";
import { isObject } from "../domain/plain-object.ts";
import type { ListRefusal } from "./coded-failure.ts";
import type {
  InvalidRoute,
  NoCommonPattern,
  NotAFunction,
  NotARoute,
  RouteFailure as CodedFailure,
} from "./coded-route-failure.ts";
import type { InvalidPath } from "./invalid-path.ts";
import type {
  UnreadableParameter,
  UnreadableRoute,
  UnwritableParameter,
  UnwritableRoute,
} from "./invalid-route-values.ts";

/** Changes a value of any kind. */
type Change = (value: unknown) => unknown;

/** A property of a failure, with its name. */
type Field = readonly [name: string, value: unknown];

/** The field names of a union, including fields found on only one member. */
type FailureField<Failure> = Failure extends object ? keyof Failure : never;

/** The fields of a tagged route failure or one of its nested failures. */
type TaggedField = FailureField<
  | UnreadableRoute
  | UnwritableRoute
  | UnreadableParameter
  | UnwritableParameter
  | InvalidPath<"url">
  | InvalidSegment<"url">
>;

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
  | NotAFunction
  | NotARoute;

// A typed field can be hidden or inherited. Read each field from the original
// object, so an accessor receives that object as its `this`.
const taggedFields = {
  _tag: true,
  expected: true,
  failures: true,
  index: true,
  name: true,
  part: true,
  position: true,
  problem: true,
  reason: true,
  text: true,
} satisfies Record<TaggedField, true>;
const names = /* @__PURE__ */ Object.keys(taggedFields);

/**
 * Gives a failure with a `_tag` the form with a `code`, so that the sentences
 * about failures are written only once. For example,
 * `{ _tag: "Fragment", index: 2 }` becomes `{ code: "Fragment", index: 2 }`.
 * It also changes the failures inside `reason` and `failures`. A failure with
 * a `code` passes through unchanged.
 *
 * TypeScript compares the two signatures only loosely. The tests compare the
 * outcome with the failures of the main entry.
 */
export function codedFailure(failure: RouteFailure): CodedFailure;
/** Writes `code` for `_tag` in a value of any kind. */
export function codedFailure(failure: unknown): unknown {
  return codedRoute(failure);
}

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
    isObject(value) && !("code" in value) ? codedObject(value, inside) : value;

const codedObject = (value: object, inside: Change): object => {
  const hasField = (name: string) => name in value;
  const code = codedField(inside);
  const read = (name: string): Field => code([name, Reflect.get(value, name)]);
  return Object.fromEntries(names.filter(hasField).map(read));
};

/** A failure with no other inside, such as that of a name or a parameter. */
const codedInnermost = /* @__PURE__ */ codedWith(identity);

/** The failure of a path can have that of a name inside. */
const codedReason = /* @__PURE__ */ codedWith(codedInnermost);

/** `reason` is one failure, and `failures` is a list of them. */
const codedInside: Change = value =>
  isList(value) ? value.map(codedInnermost) : codedReason(value);

const codedRoute = /* @__PURE__ */ codedWith(codedInside);
