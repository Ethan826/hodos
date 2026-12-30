import assert from "node:assert/strict";
import { test } from "node:test";
import { Effect, Layer, ManagedRuntime, Result } from "effect";
import * as E from "fp-ts/lib/Either.js";
import * as T from "fp-ts/lib/Task.js";
import * as TE from "fp-ts/lib/TaskEither.js";
import type { Result as NeverResult } from "neverthrow";
import { err, errAsync, ok, okAsync } from "neverthrow";
import * as forEffect from "../../src/facade/effect/zipper/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/zipper/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/zipper/index.ts";
import { posix } from "../../src/facade/index.ts";
import {
  extract,
  map,
  safeSequence,
  safeTraverse,
} from "../../src/facade/zipper/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import type { State } from "../domain/zipper-oracle.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import { dataOf, stateOf, treeOf, zipperOf } from "./zipper-subjects.ts";

const runtime = ManagedRuntime.make(Layer.empty);

const rows = ["", "/b", "/b/x", "/b/y", "/a", "/a/x"].map(
  (path, index) => [path, index] as const,
);
const state: State = { rows, at: "/a" };
const focused: Posix = zipperOf(state);
const doubled = {
  ...state,
  rows: rows.map(([path, value]) => [path, value * 2]),
};

/** Records the calls of a step that fails from the value 3 on. */
const recording = <R>(
  succeed: (value: number) => R,
  refuse: (reason: string) => R,
) => {
  const called: Array<number> = [];
  const step = (value: number) => {
    called.push(value);
    return value < 3 ? succeed(value * 2) : refuse(`bad ${String(value)}`);
  };
  return { called, step };
};

const extractNumber = (zipper: Posix) => extract(zipper);
const upToFailure = [0, 1, 2, 3];

await test("the plain entry collects results, and stops at a failure", () => {
  const double = (value: number) =>
    ({ success: true, data: value * 2 }) as const;
  assert.deepEqual(stateOf(dataOf(safeTraverse(focused, double))), doubled);
  assert.deepEqual(
    stateOf(dataOf(safeSequence(map(focused, double)))),
    doubled,
  );
  const { called, step } = recording<
    ReturnType<typeof double> | { success: false; error: string }
  >(
    data => ({ success: true, data }),
    error => ({ success: false, error }),
  );
  assert.deepEqual(safeTraverse(focused, step), {
    success: false,
    error: "bad 3",
  });
  assert.deepEqual(called, upToFailure);
});

await test("Effect runs one at a time, or as many as it is told", async () => {
  const run = async (concurrency?: number | "unbounded") => {
    let running = 0;
    let most = 0;
    const step = (value: number) =>
      Effect.gen(function* () {
        running += 1;
        most = Math.max(most, running);
        yield* Effect.sleep(1);
        running -= 1;
        return value * 2;
      });
    const result = await runtime.runPromise(
      forEffect.traverse(focused, step, { concurrency }),
    );
    assert.deepEqual(stateOf(result), doubled);
    return most;
  };
  assert.equal(await run(), 1);
  assert.equal(await run(2), 2);
  assert.equal(await run("unbounded"), rows.length);
});

await test("Effect stops at a failure, and keeps its type", () => {
  const { called, step } = recording<Effect.Effect<number, string>>(
    Effect.succeed,
    Effect.fail,
  );
  const failing: Effect.Effect<Posix, string> = forEffect.traverse(
    focused,
    step,
  );
  assert.deepEqual(
    runtime.runSync(Effect.result(failing)),
    Result.fail("bad 3"),
  );
  assert.deepEqual(called, upToFailure);
  const effects = map(focused, value => Effect.succeed(value * 2));
  const sequenced = runtime.runSync(forEffect.sequence(effects));
  assert.deepEqual(stateOf(sequenced), doubled);
});

await test("fp-ts joins the steps as its applicative says", async () => {
  const { called, step } = recording<E.Either<string, number>>(E.right, E.left);
  const failed: E.Either<string, Posix> = forFpTs.traverse(E.Applicative)(step)(
    focused,
  );
  assert.deepEqual(failed, E.left("bad 3"));
  // `step` is called for every value. An applicative cannot say when to stop.
  assert.deepEqual(called, [0, 1, 2, 3, 4, 5]);
  const started: Array<number> = [];
  const task =
    (value: number): TE.TaskEither<string, number> =>
    () => {
      started.push(value);
      return Promise.resolve(
        value < 3 ? E.right(value * 2) : E.left(`bad ${String(value)}`),
      );
    };
  const inOrder = forFpTs.traverse(TE.ApplicativeSeq)(task)(focused);
  assert.deepEqual(started, []);
  assert.deepEqual(await inOrder(), E.left("bad 3"));
  assert.deepEqual(started, upToFailure);
  started.length = 0;
  await forFpTs.traverse(TE.ApplicativePar)(task)(focused)();
  // All of them start, in an order that fp-ts does not promise.
  assert.deepEqual(started.sort(), [0, 1, 2, 3, 4, 5]);
  const tasks = map(focused, value => T.of(value * 2));
  const sequenced = await forFpTs.sequence(T.ApplicativePar)(tasks)();
  assert.deepEqual(stateOf(sequenced), doubled);
});

await test("neverthrow stops at a failure, also when it waits", async () => {
  const plain = recording<NeverResult<number, string>>(ok, err);
  const failed = forNeverthrow.traverse(focused, plain.step);
  assert.deepEqual(failed, err("bad 3"));
  assert.deepEqual(plain.called, upToFailure);
  const waiting = recording(
    value => okAsync<number, string>(value),
    reason => errAsync<number, string>(reason),
  );
  const later = await forNeverthrow.traverseAsync(focused, waiting.step);
  assert.deepEqual(later, err("bad 3"));
  assert.deepEqual(waiting.called, upToFailure);
  const good = await forNeverthrow.traverseAsync(focused, value =>
    okAsync(value * 2),
  );
  assert.ok(good.isOk());
  assert.deepEqual(stateOf(good.value), doubled);
  const all = await forNeverthrow.sequenceAsync(
    map(focused, value => okAsync(value * 2)),
  );
  assert.ok(all.isOk());
  assert.deepEqual(stateOf(all.value), doubled);
  const now = forNeverthrow.sequence(map(focused, value => ok(value * 2)));
  assert.ok(now.isOk());
  assert.deepEqual(stateOf(now.value), doubled);
});

await test("the adapters do what the plain entry does", () => {
  const a = posix.segment("a");
  const x = posix.segment("x");
  const leaf = treeOf([["", 9]]);
  const missing = { _tag: "MissingEntry" };
  assert.deepEqual(forEffect.down(focused, a), Result.fail(missing));
  assert.deepEqual(forFpTs.down(a)(focused), E.left(missing));
  assert.deepEqual(
    forNeverthrow.down(focused, a),
    err({ code: "MissingEntry" }),
  );
  const effects = [
    Result.map(forEffect.down(focused, x), extract),
    Result.map(forEffect.up(focused), extract),
    Result.map(forEffect.follow(focused, posix.file(x)), extract),
  ];
  const eithers = [
    E.map(extractNumber)(forFpTs.down(x)(focused)),
    E.map(extractNumber)(forFpTs.up(focused)),
    E.map(extractNumber)(forFpTs.follow(posix.file(x))(focused)),
  ];
  assert.deepEqual(effects, [5, 0, 5].map(Result.succeed));
  assert.deepEqual(eithers, [5, 0, 5].map(E.right));
  const edited = [
    forEffect.insert(focused, a, leaf),
    forEffect.remove(focused),
    forEffect.rename(focused, x),
  ].map(result => ("success" in result ? stateOf(result.success) : undefined));
  const editedAgain = [
    forFpTs.insert(a, leaf)(focused),
    forFpTs.remove(focused),
    forFpTs.rename(x)(focused),
  ].map(result => ("right" in result ? stateOf(result.right) : undefined));
  const expected = [
    oracle.insert(state, "a", [["", 9]]),
    oracle.remove(state),
    oracle.rename(state, "x"),
  ];
  assert.deepEqual(edited, expected);
  assert.deepEqual(editedAgain, expected);
});

await test("safeSequence gives the first failure in the tree", () => {
  const refuse = (value: number): SafeResult<number, string> =>
    value < 3
      ? { success: true, data: value }
      : { success: false, error: `bad ${String(value)}` };
  assert.deepEqual(safeSequence(map(focused, refuse)), {
    success: false,
    error: "bad 3",
  });
});

await test("a step gets the value and nothing else", () => {
  const inputs: Array<number> = [];
  const step = (...input: ReadonlyArray<unknown>) => {
    inputs.push(input.length);
    return Effect.void;
  };
  runtime.runSync(forEffect.traverse(focused, step));
  assert.deepEqual(inputs, [1, 1, 1, 1, 1, 1]);
});

await test("Effect gets the declared option and no other", () => {
  const options = { concurrency: 2, discard: true };
  const effects = map(focused, value => Effect.succeed(value * 2));
  const results = [
    forEffect.traverse(focused, value => Effect.succeed(value * 2), options),
    forEffect.sequence(effects, options),
  ].map(effect => runtime.runSync(effect));
  assert.deepEqual(results.map(stateOf), [doubled, doubled]);
});

for (const bad of [0, 3])
  await test(`neverthrow rejects if step ${String(bad)} throws`, async () => {
    const called: Array<number> = [];
    const step = (value: number) => {
      called.push(value);
      return value === bad
        ? assert.fail(new Error("thrown"))
        : okAsync<number, string>(value);
    };
    const running = forNeverthrow.traverseAsync(focused, step);
    const [outcome] = await Promise.allSettled([running]);
    assert.ok(outcome.status === "rejected");
    assert.equal(String(outcome.reason), "Error: thrown");
    assert.deepEqual(
      called,
      [0, 1, 2, 3].filter(value => value <= bad),
    );
  });
