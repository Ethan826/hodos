import { safeRoute } from "../../src/facade/routes/index.ts";
import { untyped } from "../../test/format/returns.ts";
import type { Table } from "./untyped-calls.fixtures.ts";
import { constant, takes, takesAny } from "./untyped-calls.fixtures.ts";
import {
  as,
  checked,
  choice,
  described,
  failure,
  first,
  functions,
  inner,
  item,
  other,
  parameterName,
  path,
  query,
  root,
  second,
  tried,
  url,
  values,
  wrapped,
} from "./untyped-route-parameters.fixtures.ts";
import type { Parameter } from "./untyped-trials.fixtures.ts";

/**
 * Calls a function that makes a conversion, and describes a query with the
 * answer. Such a function never refuses anything itself. The route does.
 */
const usedInQuery =
  (exported: object) =>
  (...input: ReadonlyArray<unknown>): unknown =>
    untyped(safeRoute, [], { q: untyped(exported, ...input) });

const isCallable = (exported: unknown): exported is object =>
  typeof exported === "function";
const preparedBy = (prepare: (exported: object) => unknown) => {
  const prepareCallable = (exported: unknown): unknown =>
    isCallable(exported) ? prepare(exported) : exported;
  const inOneStep = (input: ReadonlyArray<Parameter>) => [input];
  return (...styles: ReadonlyArray<ReadonlyArray<Parameter>>) =>
    takesAny(styles.map(inOneStep), prepareCallable);
};

const makes = preparedBy(usedInQuery);

/** `transform(functions)(inner)` as one call, for `usedInQuery`. */
const inOneCall =
  (exported: object) =>
  (given: unknown, inner: unknown): unknown => {
    const waiting = untyped(exported, given);
    return isCallable(waiting) ? untyped(waiting, inner) : waiting;
  };
const makesLater = preparedBy(exported => usedInQuery(inOneCall(exported)));

/** `param` refuses nothing either. The route with the parameter does. */
const makesParameter = preparedBy(
  exported =>
    (...input: ReadonlyArray<unknown>) =>
      untyped(safeRoute, [untyped(exported, ...input)]),
);

const unknownSentence =
  "This is not a failure that this version of Hodos knows.";

/**
 * `describeFailure` answers anything with a sentence. The sentence for what is
 * no failure counts as a refusal here, so that every other answer is found.
 */
const describesFailures = preparedBy(exported => (failure: unknown) => {
  const sentence = untyped(exported, failure);
  return sentence === unknownSentence
    ? { success: false, error: { code: "NotAFailure" } }
    : sentence;
});

const describes = takes([path, query]);
const joins = takesAny([[[described, second]], [[second], [described]]]);
const ofRoute = takes([described]);
const reads = takes([described, url]);
const writes = takes([root, values]);

/**
 * What every entry for routes exports. `conversionFaults` has a third argument,
 * a function that compares two values, which the gate leaves out: JavaScript
 * itself throws a `TypeError` for a value that is no function.
 */
const shared: Table = {
  boolean: constant,
  instant: constant,
  integer: constant,
  number: constant,
  text: constant,
  append: joins,
  conversion: makes([functions]),
  conversionFaults: takes([checked.kind, tried]),
  describeFailure: describesFailures([failure]),
  list: makes([item.kind], [item.place]),
  oneOf: makes([choice, { ...choice, name: "other choice" }]),
  optional: makes([inner.kind], [inner.place]),
  pair: makes([first.kind, other.kind], [first.place, other.place]),
  param: makesParameter([parameterName, as.kind], [parameterName, as.place]),
  parts: ofRoute,
  pattern: ofRoute,
  route: describes,
  transform: makesLater([functions, wrapped.kind], [functions, wrapped.place]),
  withTrailingSlash: ofRoute,
  withoutQuery: ofRoute,
};

const adapter: Table = {
  ...shared,
  parse: reads,
  parseLenient: reads,
  render: writes,
  renderUrl: writes,
};

/** In fp-ts, the function waits for the text or the values. */
const fpTs: Table = {
  ...shared,
  parse: takes([described], [url]),
  parseLenient: takes([described], [url]),
  render: takes([root], [values]),
  renderUrl: takes([root], [values]),
};

const main: Table = {
  ...shared,
  parse: reads,
  parseLenient: reads,
  safeAppend: joins,
  safeParse: reads,
  safeParseLenient: reads,
  safePattern: ofRoute,
  safeRender: writes,
  safeRenderUrl: writes,
  safeRoute: describes,
};

/** The table of each entry for routes, by its name in package.json. */
export const routeTables = {
  "./effect/routes": adapter,
  "./fp-ts/routes": fpTs,
  "./neverthrow/routes": adapter,
  "./routes": main,
} satisfies Readonly<Record<string, Table>>;
