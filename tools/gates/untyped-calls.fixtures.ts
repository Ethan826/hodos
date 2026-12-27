import { inspect } from "node:util";
import { Schema } from "effect";
import { attempt } from "../../test/format/returns.ts";
import type { Values } from "./untyped-values.fixtures.ts";

/** One argument of a function. */
export interface Parameter {
  readonly name: string;
  /** A value that the function takes. */
  readonly right: unknown;
  /** The codes that a refusal of this argument can have. */
  readonly codes: ReadonlyArray<string>;
  /** Whether a value is right here, so that the gate leaves it out. */
  readonly isRight: (value: unknown) => boolean;
}

/** The arguments of the first call, then those of the function it gives. */
type Steps = ReadonlyArray<ReadonlyArray<Parameter>>;

/** An export that is no function, such as `posix.root`. */
interface Constant {
  readonly kind: "constant";
}

/** An export with functions of its own, such as `win32` or `EqPath`. */
export interface Table {
  readonly [name: string]: Row | Table;
}

/** An export that another library defines, such as an Effect service. */
interface Foreign {
  readonly kind: "foreign";
  /** Whether the export is what the row says, by the library's own check. */
  readonly recognize: (exported: unknown) => boolean;
}

/** What the gate knows about one function. */
interface Callable {
  readonly kind: "function";
  /** The ways to call it. `append` has two. */
  readonly styles: ReadonlyArray<Steps>;
  /** Turns the export into a function, for a schema. */
  readonly prepare: (exported: unknown) => unknown;
}

type Row = Constant | Foreign | Callable;

/** What the gate found in one entry, and how much it looked at. */
export interface Report {
  readonly findings: ReadonlyArray<string>;
  readonly functions: number;
  readonly calls: number;
}

export const constant: Constant = { kind: "constant" };

export const foreign = (recognize: Foreign["recognize"]): Foreign => ({
  kind: "foreign",
  recognize,
});

export const parameter = (
  name: string,
  right: unknown,
  codes: ReadonlyArray<string>,
  isRight: (value: unknown) => boolean,
): Parameter => ({ name, right, codes, isRight });

const unchanged = (exported: unknown): unknown => exported;

/** A function with one way to call it, a list of arguments for each call. */
export const takes = (...steps: Steps): Callable => takesAny([steps]);

/** A function with several ways to call it. */
export const takesAny = (
  styles: ReadonlyArray<Steps>,
  prepare = unchanged,
): Callable => ({ kind: "function", styles, prepare });

const isRow = (entry: Row | Table): entry is Row =>
  typeof entry.kind === "string";

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

/** Whether a value is a function or has one, as an fp-ts `Eq` does. */
const hasFunctions = (value: unknown): boolean => {
  const isFunction = (member: unknown) => typeof member === "function";
  return (
    isFunction(value)
    || (isObject(value) && Object.values(value).some(isFunction))
  );
};

const sum = (left: number, right: number) => left + right;

const merge = (reports: ReadonlyArray<Report>): Report => ({
  findings: reports.flatMap(({ findings }) => findings),
  functions: reports.map(({ functions }) => functions).reduce(sum, 0),
  calls: reports.map(({ calls }) => calls).reduce(sum, 0),
});

const found = (...findings: ReadonlyArray<string>): Report => ({
  findings,
  functions: 0,
  calls: 0,
});

/**
 * Compares the exports of an entry with its table, in both directions, and
 * calls each function with every value in each argument. A finding names the
 * export, the argument and the label of the value.
 */
export const inspectEntry = (
  path: string,
  exported: object,
  table: Table,
  values: Values,
): Report => {
  const inspectExport = (name: string): Report => {
    const entry = table[name];
    const place = path + "." + name;
    if (entry === undefined) return found(place + ": no row in the table");
    const value: unknown = Reflect.get(exported, name);
    if (isRow(entry)) return inspectRow(place, value, entry, values);
    return isObject(value)
      ? inspectEntry(place, value, entry, values)
      : found(place + ": not a group");
  };
  const names = Object.keys(exported);
  const isGone = (name: string) => !names.includes(name);
  const reportGone = (name: string) => found(`${path}.${name}: no such export`);
  return merge([
    ...(names.length === 0 ? [found(path + ": no exports")] : []),
    ...names.map(inspectExport),
    ...Object.keys(table).filter(isGone).map(reportGone),
  ]);
};

/** The row of an export that has no call for the gate to make. */
const inspectOther = (
  place: string,
  exported: unknown,
  row: Constant | Foreign,
): Report => {
  if (row.kind === "foreign") {
    return row.recognize(exported)
      ? found()
      : found(place + ": not what the table says");
  }
  return hasFunctions(exported)
    ? found(place + ": a function in the row of a constant")
    : found();
};

const inspectRow = (
  place: string,
  exported: unknown,
  row: Row,
  values: Values,
): Report => {
  if (row.kind !== "function") return inspectOther(place, exported, row);
  const called = row.prepare(exported);
  const inspectStyle = (steps: Steps) =>
    inspectCalls(place, called, steps, values);
  return merge([
    { findings: [], functions: 1, calls: 0 },
    ...row.styles.map(inspectStyle),
  ]);
};

/** One series of calls in which a single argument is wrong. */
interface Trial {
  readonly argument: string;
  readonly label: string;
  readonly codes: ReadonlyArray<string>;
  readonly calls: ReadonlyArray<ReadonlyArray<unknown>>;
}

const rightOf = ({ right }: Parameter): unknown => right;
const rightCall = (step: ReadonlyArray<Parameter>) => step.map(rightOf);

/** The trials of a function: each argument with each of its wrong values. */
const trialsOf = (steps: Steps, values: Values): ReadonlyArray<Trial> => {
  const trialsOfArgument = (wrong: Parameter): ReadonlyArray<Trial> => {
    const isWrong = ([, value]: readonly [string, unknown]) =>
      !wrong.isRight(value);
    const trialOf = ([label, value]: readonly [string, unknown]): Trial => {
      const inputOf = (given: Parameter) =>
        given === wrong ? value : given.right;
      const callOf = (step: ReadonlyArray<Parameter>) => step.map(inputOf);
      return {
        argument: wrong.name,
        label,
        codes: wrong.codes,
        calls: steps.map(callOf),
      };
    };
    return Object.entries(values).filter(isWrong).map(trialOf);
  };
  return steps.flat().flatMap(trialsOfArgument);
};

/** Names one or two values, or counts them and names the first. */
const summarize = (labels: ReadonlyArray<string>): string =>
  labels.length > 2
    ? `${String(labels.length)} values, such as ${labels.slice(0, 1).join()}`
    : labels.join(" and ");

/** One line for each argument and wrong answer, with the values behind it. */
const problemsOf = (
  called: unknown,
  trials: ReadonlyArray<Trial>,
): ReadonlyArray<string> => {
  const labelsOf = new Map<string, ReadonlyArray<string>>();
  for (const { argument, label, codes, calls } of trials) {
    const problem = problemOf(outcomeOf(called, calls), codes);
    if (problem !== undefined) {
      const key = `${argument}: ${problem}`;
      labelsOf.set(key, [...(labelsOf.get(key) ?? []), label]);
    }
  }
  const lineOf = ([key, labels]: readonly [string, ReadonlyArray<string>]) =>
    `${key} for ${summarize(labels)}`;
  return [...labelsOf].map(lineOf);
};

/** Makes the right call once, and then every trial. */
const inspectCalls = (
  place: string,
  called: unknown,
  steps: Steps,
  values: Values,
): Report => {
  const control = outcomeOf(called, steps.map(rightCall));
  const controlProblems = isRefusal(control)
    ? ["the right values: " + describe(control)]
    : [];
  const trials = trialsOf(steps, values);
  const inPlace = (problem: string) => `${place}, ${problem}`;
  return {
    findings: [...controlProblems, ...problemsOf(called, trials)].map(inPlace),
    functions: 0,
    calls: trials.length + 1,
  };
};

/** How a call ended: with a value, or with something that it threw. */
type Outcome = ReturnType<typeof attempt<unknown>>;

/** Makes the calls one after another, until one of them gives a failure. */
const outcomeOf = (
  called: unknown,
  calls: ReadonlyArray<ReadonlyArray<unknown>>,
): Outcome => {
  const callNext = (
    current: unknown,
    input: ReadonlyArray<unknown>,
  ): unknown =>
    typeof current === "function"
      ? Reflect.apply(current, undefined, input)
      : current;
  return attempt(() => calls.reduce(callNext, called));
};

/**
 * The failure in a result of any of the four libraries. The main entry and
 * neverthrow call it `error`, Effect `failure` and fp-ts `left`.
 */
const failureOf = (value: unknown): unknown => {
  if (!isObject(value)) return undefined;
  if ("error" in value) return value.error;
  if ("failure" in value) return value.failure;
  return "left" in value ? value.left : undefined;
};

const isError = Schema.is(Schema.instanceOf(Error));

/** A plain `Error` of JavaScript, and none of the classes made from it. */
const isPlainError = (error: unknown): error is Error =>
  isError(error) && Object.getPrototypeOf(error) === Error.prototype;

const isRefusal = (outcome: Outcome): boolean =>
  "failure" in outcome || failureOf(outcome.success) !== undefined;

const describe = (outcome: Outcome): string => {
  if ("success" in outcome) {
    return "gave " + inspect(outcome.success, { breakLength: Infinity });
  }
  const { failure } = outcome;
  return "threw " + (isError(failure) ? failure.name : inspect(failure));
};

/** What is wrong with the answer to a wrong value, if anything is. */
const problemOf = (
  outcome: Outcome,
  codes: ReadonlyArray<string>,
): string | undefined => {
  const isCoded = Schema.is(
    Schema.Union([
      Schema.Struct({ code: Schema.Literals(codes) }),
      Schema.Struct({ _tag: Schema.Literals(codes) }),
    ]),
  );
  const isRight =
    "success" in outcome
      ? isCoded(failureOf(outcome.success))
      : isPlainError(outcome.failure) && isCoded(outcome.failure.cause);
  return isRight ? undefined : describe(outcome);
};
