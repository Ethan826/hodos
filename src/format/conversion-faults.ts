import type { AnyConversion } from "../domain/conversion.ts";
import { partsOf } from "../domain/conversion.ts";
import type { Equivalence } from "../domain/equivalence.ts";
import { listOf } from "../domain/equivalence.ts";
import { pipe } from "../domain/flow.ts";
import { hasHole } from "../domain/holes.ts";
import type { InvalidRoute } from "../domain/invalid-route.ts";
import type { NotAList } from "../domain/list.ts";
import { isList, itemsOf, notAList } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import { fail, flatMap, map, mapError, match } from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { describeRoute } from "../domain/route.ts";
import type { ValueOf } from "../domain/route-types.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import { readableValue } from "./conversion-text.ts";
import type {
  UnwritableParameter,
  UnwritableRoute,
} from "./invalid-route-values.ts";
import type { LenientReading } from "./route-parse.ts";
import { parseRouteLenient } from "./route-parse.ts";
import { renderRoute } from "./route-render.ts";

/**
 * A value that a conversion does not carry through a URL. `"unwritable"`
 * means that it was refused, with a few words in `expected` on what the
 * conversion takes, and the `position` of a bad item of a list. `"changed"`
 * means that it was written, and that `read` is what came back.
 */
export type ConversionFault<A> =
  | {
      readonly problem: "unwritable";
      readonly value: A;
      readonly expected: string;
      readonly position?: number;
    }
  | { readonly problem: "changed"; readonly value: A; readonly read: A };

/** The comparison for `conversionFaults` is something that cannot be called. */
export type NotAFunction = TaggedUnion<{ NotAFunction: object }>;

/** The name of the one parameter of the route that the values pass through. */
const name = "value";

/** What an item has to be, because `tag=` is the empty list. */
const item = "a text that is not empty";

/**
 * Writes each value into a query and reads it back, and gives the values that
 * did not come through, in order. It uses the writer and the reader of routes,
 * so it finds what a route would do. A conversion that no query can have gives
 * the failure of a description. Values that are no list are refused, because
 * an empty answer would say that they all passed. A comparison that is no
 * function is refused before any value is tried.
 */
export function findFaults<C extends AnyConversion>(
  conversion: C,
  values: ReadonlyArray<ValueOf<C>>,
  equals?: (left: ValueOf<C>, right: ValueOf<C>) => boolean,
): Result<
  ReadonlyArray<ConversionFault<ValueOf<C>>>,
  InvalidRoute | NotAList | NotAFunction
>;
/** Gives the values that did not come through. */
export function findFaults(
  conversion: AnyConversion,
  values: unknown,
  equals?: Equivalence,
): unknown {
  if (!isList(values) || hasHole(values)) return fail(notAList());
  if (!isComparison(equals)) return fail(notAFunction());
  const faultsIn = (route: AnyRoute) =>
    itemsOf(values).flatMap(
      faultOf(route, equals ?? equivalenceOf(conversion)),
    );
  return pipe(describeRoute([], { [name]: conversion }), map(faultsIn));
}

const notAFunction = (): NotAFunction => ({ _tag: "NotAFunction" });

/** A comparison may be left out. TypeScript does not check a plain call. */
const isComparison = (equals: unknown): boolean =>
  equals === undefined || typeof equals === "function";

/** Compares two values of a conversion, or two lists of them. */
const equivalenceOf = (conversion: AnyConversion): Equivalence => {
  const { codec, shape } = partsOf(conversion);
  return shape === "list" ? listOf(codec.equals) : codec.equals;
};

/** Passes one value through the route. No fault is an empty list. */
const faultOf =
  (route: AnyRoute, equals: Equivalence) =>
  (value: unknown): ReadonlyArray<ConversionFault<unknown>> => {
    const readBack = (url: string) =>
      pipe(parseRouteLenient(route, url), mapError(notReadable));
    const compare = ({ query }: LenientReading) =>
      value === undefined || equals(value, query[name])
        ? []
        : [{ problem: "changed", value, read: query[name] } as const];
    const refuse = (reason: Refusal) => [
      { problem: "unwritable", value, ...reason } as const,
    ];
    return pipe(
      renderRoute(route, { query: { [name]: value } }),
      mapError(refusalOf),
      flatMap(readBack),
      match({ onSuccess: compare, onFailure: refuse }),
    );
  };

/** Why a value was not written. */
interface Refusal {
  readonly expected: string;
  readonly position?: number;
}

/** A conversion that is not pure can write a text that it does not read. */
const notReadable = (): Refusal => ({ expected: readableValue });

/** The query has one parameter, so it has one fault. */
const refusalOf = (fault: UnwritableRoute): Refusal => {
  if (!("failures" in fault)) return notReadable();
  const [only] = fault.failures;
  return reasonOf(only);
};

const reasonOf = (fault: UnwritableParameter): Refusal => {
  if ("expected" in fault) return expectationOf(fault);
  return "position" in fault
    ? { expected: item, position: fault.position }
    : { expected: "a value" };
};

const expectationOf = (fault: Refusal): Refusal =>
  "position" in fault
    ? { expected: fault.expected, position: fault.position }
    : { expected: fault.expected };
