import type { TaggedAs } from "../domain/is-tagged.ts";
import { isTagged } from "../domain/is-tagged.ts";
import type { NonEmpty } from "../domain/list.ts";
import type {
  UnreadableParameter,
  UnreadableRoute,
  UnwritableParameter,
  UnwritableRoute,
} from "./coded-route-failure.ts";
import type {
  UnreadableParameter as ReadFault,
  UnwritableParameter as WriteFault,
} from "./invalid-route-values.ts";
import { expectationOf } from "./query-values.ts";

/** A value of a query parameter that its conversion refused. */
type RefusedValue = TaggedAs<
  ReadFault | WriteFault,
  "InvalidValue" | "UnwritableValue"
>;

const isMissingParameter = /* @__PURE__ */ isTagged("MissingParameter");

/** Writes one failure for each parameter that could not be read. */
export const readingFailures = ({
  failures,
}: {
  readonly failures: NonEmpty<ReadFault>;
}): UnreadableRoute => ({
  code: "InvalidQuery",
  failures: mapFailures(failures, readFailure),
});

/** Writes one failure for each parameter that could not be written. */
export const writingFailures = ({
  failures,
}: {
  readonly failures: NonEmpty<WriteFault>;
}): UnwritableRoute => ({
  code: "InvalidQuery",
  failures: mapFailures(failures, writeFailure),
});

/** Keeps the guarantee that there is at least one failure. */
const mapFailures = <Fault, Failure>(
  [first, ...others]: NonEmpty<Fault>,
  write: (fault: Fault) => Failure,
): NonEmpty<Failure> => [write(first), ...others.map(write)];

const readFailure = (fault: ReadFault): UnreadableParameter => {
  if ("expected" in fault)
    return { code: "InvalidValue", ...refusedValue(fault) };
  if ("position" in fault) return emptyItem(fault);
  return parameterFailure(fault);
};

/** Writes a fault about how often a parameter occurs. */
const parameterFailure = (
  fault: TaggedAs<ReadFault, "MissingParameter" | "RepeatedParameter">,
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
}: TaggedAs<WriteFault, "MissingValue">): UnwritableParameter => ({
  code: "MissingValue",
  name,
});

const refusedValue = (fault: RefusedValue) => ({
  name: fault.name,
  ...expectationOf(fault),
});

const emptyItem = ({
  name,
  position,
}: TaggedAs<ReadFault | WriteFault, "EmptyItem">): Extract<
  UnreadableParameter,
  { readonly code: "EmptyItem" }
> => ({ code: "EmptyItem", name, position });
