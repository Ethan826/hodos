import assert from "node:assert/strict";
import { test } from "node:test";
import * as routes from "../../src/facade/routes/index.ts";
import { attempt, untyped } from "../format/returns.ts";
import { argumentsOf, odd } from "./route-odd-values.ts";
import { thrownBy } from "./thrown.ts";

/** An object that throws for every question except `typeof`. */
const revoked = () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  return proxy;
};

/** What a call gives. A function that waits for more gets the value too. */
const answerOf = (call: object, input: ReadonlyArray<unknown>) => {
  const answer = untyped(call, ...input);
  return typeof answer === "function" && !Object.is(answer, input[0])
    ? input.map(value => untyped(answer, value))
    : [answer];
};

const notARoute = { code: "NotARoute" };

const isFunction = (value: unknown): value is object =>
  typeof value === "function";
const functions = Object.entries(routes)
  .map(([name, value]): readonly [string, unknown] => [name, value])
  .flatMap(([name, value]) => (isFunction(value) ? [{ name, value }] : []));

/** The functions with a plain name that throw a failure for a wrong value. */
const throwing = [
  ...["append", "conversionFaults", "parse", "parseLenient", "parts"],
  ...["pattern", "route", "withTrailingSlash", "withoutQuery"],
];
const total = functions.filter(({ name }) => !throwing.includes(name));

await test("the sweep has every function of the entry", () => {
  assert.equal(functions.length, 24);
  assert.equal(total.length, functions.length - throwing.length);
});

for (const { name, value: call } of total) {
  await test(`${name} never throws for a value of another kind`, () => {
    assert.doesNotThrow(() => answerOf(call, []));
    for (const value of odd)
      for (const input of argumentsOf(value)) answerOf(call, input);
  });
}

/** What a plain Error holds as its cause, or nothing for another value. */
const causeOf = (thrown: unknown): unknown =>
  Object.getPrototypeOf(thrown) === Error.prototype
    ? Reflect.get(Object(thrown), "cause")
    : undefined;

/** Whether a thrown value is the plain Error that carries a failure. */
const isRefusal = (thrown: unknown) =>
  typeof Reflect.get(Object(causeOf(thrown)), "code") === "string";

for (const { name, value: call } of functions) {
  if (!throwing.includes(name)) continue;
  await test(`${name} throws only a failure of Hodos`, () => {
    const calls = odd.flatMap(argumentsOf);
    const outcomes = [[], ...calls].map(input =>
      attempt(() => answerOf(call, input)),
    );
    const thrown = outcomes.flatMap(outcome =>
      "failure" in outcome ? [outcome.failure] : [],
    );
    assert.ok(thrown.length > odd.length);
    assert.deepEqual(
      thrown.filter(failure => !isRefusal(failure)),
      [],
    );
  });
}

/**
 * JavaScript throws a TypeError for each question about such a value, so only
 * a function that does not look into it can return.
 */
await test("a revoked proxy is refused by JavaScript itself", () => {
  const isStopped = ({ value: call }: (typeof functions)[number]) => {
    const outcome = attempt(() => answerOf(call, [revoked()]));
    return "failure" in outcome && !isRefusal(outcome.failure);
  };
  const stopped = functions.filter(isStopped).map(({ name }) => name);
  const others = functions.map(({ name }) => name);
  assert.deepEqual(
    others.filter(name => !stopped.includes(name)),
    ["conversionFaults", "oneOf", "param"],
  );
});

/**
 * With one argument, `append` waits for the route before it. A program that
 * passes `undefined` as the second one has lost a route, and must hear of it.
 */
await test("an undefined second route is refused, and not waited for", () => {
  const { append, route, safeAppend } = routes;
  const user = route(["u"]);
  const error = { code: "NotARoute" };
  assert.deepEqual(untyped(safeAppend, user, undefined), {
    success: false,
    error,
  });
  assert.deepEqual(
    thrownBy(() => untyped(append, user, undefined)).cause,
    error,
  );
});

/** What a call throws as a cause, or nothing if it returns. */
const refusalsOf = (call: object): ReadonlyArray<unknown> => {
  const refusalOf = (input: ReadonlyArray<unknown>): unknown => {
    const outcome = attempt(() => answerOf(call, input));
    return "failure" in outcome ? causeOf(outcome.failure) : undefined;
  };
  return odd.flatMap(argumentsOf).map(refusalOf);
};

/** The failures that a safe form returns for the same calls. */
const returnedBy = (call: object): ReadonlyArray<unknown> => {
  const isRefused = (answer: unknown) =>
    Reflect.get(Object(answer), "success") === false;
  const errorOf = (input: ReadonlyArray<unknown>): unknown =>
    Reflect.get(Object(answerOf(call, input).find(isRefused)), "error");
  return odd.flatMap(argumentsOf).map(errorOf);
};

interface NamedFunction {
  readonly name: string;
}

const twins: ReadonlyArray<readonly [NamedFunction, NamedFunction]> = [
  [routes.append, routes.safeAppend],
  [routes.parse, routes.safeParse],
  [routes.parseLenient, routes.safeParseLenient],
  [routes.pattern, routes.safePattern],
  [routes.route, routes.safeRoute],
];

for (const [thrower, safe] of twins) {
  await test(`${thrower.name} throws what ${safe.name} returns`, () => {
    assert.deepEqual(refusalsOf(thrower), returnedBy(safe));
  });
}

await test("a function of one route refuses only what is no route", () => {
  const { parts, withoutQuery, withTrailingSlash } = routes;
  for (const call of [parts, withoutQuery, withTrailingSlash]) {
    const causes = refusalsOf(call).filter(cause => cause !== undefined);
    assert.ok(causes.length > odd.length);
    for (const cause of causes) assert.deepEqual(cause, notARoute);
  }
});

await test("a second route of another kind is refused in both forms", () => {
  const { append, route, safeAppend } = routes;
  const user = route(["u"]);
  for (const second of [null, 7, "u", {}, ["u"]]) {
    const refused = { success: false, error: notARoute };
    assert.deepEqual(untyped(safeAppend, user, second), refused);
    assert.deepEqual(untyped(safeAppend, second, user), refused);
    for (const pair of [
      [user, second],
      [second, user],
    ]) {
      const { cause } = thrownBy(() => untyped(append, ...pair));
      assert.deepEqual(cause, notARoute);
    }
  }
});
