import { inspect } from "node:util";
import { Result, Schema } from "effect";
import { Err } from "neverthrow";
import { attempt } from "../../test/format/returns.ts";
import type { Values } from "./untyped-values.fixtures.ts";

/** One argument of a function. */
export interface Parameter {
  readonly name: string;
  /** A value that the function takes. */
  readonly right: unknown;
  /** The codes that the refusal of a wrong value can have. */
  readonly codesFor: (value: unknown) => ReadonlyArray<string>;
  /** Whether a value is right here, so that the gate leaves it out. */
  readonly isRight: (value: unknown) => boolean;
}

/** The arguments of the first call, then those of the function it gives. */
export type Steps = ReadonlyArray<ReadonlyArray<Parameter>>;

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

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
        codes: wrong.codesFor(value),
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
export const inspectCalls = (
  place: string,
  called: unknown,
  steps: Steps,
  values: Values,
) => {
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

interface Refusal {
  readonly error: unknown;
  readonly usesTag: boolean;
}

/** Effect and fp-ts carry core tags. The other results carry public codes. */
const failureOf = (value: unknown): Refusal | undefined => {
  if (!isObject(value)) return undefined;
  if ("success" in value) return failureOfSafeResult(value);
  if (Result.isResult(value)) return failureOfEffectResult(value);
  if (isNeverthrowError(value)) return { error: value.error, usesTag: false };
  return isLeft(value) ? { error: value.left, usesTag: true } : undefined;
};

const failureOfSafeResult = (
  value: object & { success: unknown },
): Refusal | undefined =>
  value.success === false && "error" in value
    ? { error: value.error, usesTag: false }
    : undefined;

const failureOfEffectResult = (
  value: Result.Result<unknown, unknown>,
): Refusal | undefined =>
  Result.isFailure(value) ? { error: value.failure, usesTag: true } : undefined;

const isNeverthrowError = Schema.is(Schema.instanceOf(Err));

const isLeft = Schema.is(
  Schema.Struct({
    _tag: Schema.Literal("Left"),
    left: Schema.Unknown,
  }),
);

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
  const hasCode = Schema.is(Schema.Struct({ code: Schema.Literals(codes) }));
  const isRight =
    "success" in outcome
      ? hasExpectedRefusal(outcome.success, codes)
      : isPlainError(outcome.failure) && hasCode(outcome.failure.cause);
  return isRight ? undefined : describe(outcome);
};

const hasExpectedRefusal = (
  value: unknown,
  codes: ReadonlyArray<string>,
): boolean => {
  const refusal = failureOf(value);
  if (refusal === undefined) return false;
  const shape = refusal.usesTag
    ? Schema.Struct({ _tag: Schema.Literals(codes) })
    : Schema.Struct({ code: Schema.Literals(codes) });
  return Schema.is(shape)(refusal.error);
};
