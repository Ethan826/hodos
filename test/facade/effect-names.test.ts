import assert from "node:assert/strict";
import { test } from "node:test";
import { flow as effectFlow } from "effect/Function";
import * as EffectOption from "effect/Option";
import * as EffectResult from "effect/Result";
import { flow } from "../../src/domain/flow.ts";
import type { Option } from "../../src/domain/option.ts";
import * as Options from "../../src/domain/option.ts";
import type { Result } from "../../src/domain/result.ts";
import {
  all,
  fail,
  flatMap,
  flip,
  fromOption,
  getFailure,
  map,
  mapError,
  match,
  succeed,
} from "../../src/domain/result.ts";

/** What a result of either library holds, in one comparable form. */
const contentsOf = <A, E>(result: Result<A, E> | EffectResult.Result<A, E>) =>
  "success" in result
    ? { success: result.success }
    : { failure: result.failure };

const assertSame = <A, E, B, F>(
  actual: Result<A, E>,
  expected: EffectResult.Result<B, F>,
) => {
  assert.deepEqual(contentsOf(actual), contentsOf(expected));
};

/** What an option of either library holds, as a list of one or none. */
const valuesOf = <A>(option: Option<A> | EffectOption.Option<A>) =>
  "value" in option ? [option.value] : [];

const assertSameOption = <A, B>(
  actual: Option<A>,
  expected: EffectOption.Option<B>,
) => {
  assert.deepEqual(valuesOf(actual), valuesOf(expected));
};

/** A negative number stands for a failure, so each one can be told apart. */
const ours = (value: number) => (value > 0 ? succeed(value) : fail(value));
const theirs = (value: number) =>
  value > 0 ? EffectResult.succeed(value) : EffectResult.fail(value);
const label = (value: number) => "changed " + String(value);

const listsUpTo = (length: number): ReadonlyArray<ReadonlyArray<number>> => {
  let level: ReadonlyArray<ReadonlyArray<number>> = [[]];
  const lists = [...level];
  for (let size = 1; size <= length; size += 1) {
    const extend = (list: ReadonlyArray<number>) => {
      const append = (value: number) => [...list, value];
      return [1, 2, -1, -2].map(append);
    };
    level = level.flatMap(extend);
    lists.push(...level);
  }
  return lists;
};

await test("all collects successes or gives the first failure, as Effect does", () => {
  for (const list of listsUpTo(4)) {
    assertSame(all(list.map(ours)), EffectResult.all(list.map(theirs)));
  }
});

await test("map, mapError and flip change the same side as Effect's", () => {
  for (const value of [1, -1]) {
    assertSame(map(label)(ours(value)), EffectResult.map(theirs(value), label));
    assertSame(
      mapError(label)(ours(value)),
      EffectResult.mapError(theirs(value), label),
    );
    assertSame(flip(ours(value)), EffectResult.flip(theirs(value)));
  }
});

await test("match and getFailure read the same side as Effect's", () => {
  const cases = {
    onSuccess: (value: number) => "success " + String(value),
    onFailure: (value: number) => "failure " + String(value),
  };
  for (const value of [1, -1]) {
    assert.equal(
      match(cases)(ours(value)),
      EffectResult.match(theirs(value), cases),
    );
    assertSameOption(
      getFailure(ours(value)),
      EffectResult.getFailure(theirs(value)),
    );
  }
});

const present = [0, 1, "", false, Number.NaN, null, undefined];

await test("fromOption fails only on an absent value, as Effect's does", () => {
  const missing = () => "missing";
  for (const value of present) {
    assertSame(
      fromOption(missing)(Options.some(value)),
      EffectResult.fromOption(EffectOption.some(value), missing),
    );
  }
  assertSame(
    fromOption(missing)(Options.none()),
    EffectResult.fromOption(EffectOption.none(), missing),
  );
});

await test("fromNullishOr drops only null and undefined, as Effect's does", () => {
  for (const value of [...present, null, undefined]) {
    assertSameOption(
      Options.fromNullishOr(value),
      EffectOption.fromNullishOr(value),
    );
  }
});

await test("map and match of an option agree with Effect's", () => {
  const cases = { onNone: () => "none", onSome: label };
  const pairs = [
    [Options.none(), EffectOption.none()],
    [Options.some(0), EffectOption.some(0)],
    [Options.some(1), EffectOption.some(1)],
  ] satisfies Array<[Option<number>, EffectOption.Option<number>]>;
  for (const [actual, expected] of pairs) {
    assertSameOption(
      Options.map(label)(actual),
      EffectOption.map(expected, label),
    );
    assert.equal(
      Options.match(cases)(actual),
      EffectOption.match(expected, cases),
    );
  }
});

await test("liftPredicate keeps what passes, as Effect's does", () => {
  const localCalls: Array<number> = [];
  const effectCalls: Array<number> = [];
  const isZero = (value: number): value is 0 => {
    localCalls.push(value);
    return value === 0;
  };
  const effectIsZero = (value: number): value is 0 => {
    effectCalls.push(value);
    return value === 0;
  };
  for (const value of [0, 1]) {
    assertSameOption(
      Options.liftPredicate(isZero)(value),
      EffectOption.liftPredicate(value, effectIsZero),
    );
  }
  assert.deepEqual(localCalls, effectCalls);
});

await test("firstSomeOf takes the first present value, as Effect's does", () => {
  const optional = (value: number) =>
    value > 0 ? Options.some(value) : Options.none();
  const theirOptional = (value: number) =>
    value > 0 ? EffectOption.some(value) : EffectOption.none();
  for (const list of listsUpTo(4)) {
    assertSameOption(
      Options.firstSomeOf(list.map(optional)),
      EffectOption.firstSomeOf(list.map(theirOptional)),
    );
  }
});

await test("flatMap of both types agrees with Effect's", () => {
  const positive = (value: number) => ours(value - 1);
  const theirPositive = (value: number) => theirs(value - 1);
  const above = (value: number) =>
    value > 1 ? Options.some(value) : Options.none();
  const theirAbove = (value: number) =>
    value > 1 ? EffectOption.some(value) : EffectOption.none();
  for (const value of [0, 1, 2, -1]) {
    assertSame(
      flatMap(positive)(ours(value)),
      EffectResult.flatMap(theirs(value), theirPositive),
    );
    assertSameOption(
      Options.flatMap(above)(Options.some(value)),
      EffectOption.flatMap(EffectOption.some(value), theirAbove),
    );
  }
  assertSameOption(
    Options.flatMap(above)(Options.none()),
    EffectOption.flatMap(EffectOption.none(), theirAbove),
  );
});

await test("flow runs its steps in order, as Effect's does", () => {
  const subtract = (left: number, right: number) => left - right;
  assert.equal(flow(subtract, label)(5, 3), effectFlow(subtract, label)(5, 3));
  assert.equal(flow(subtract, label)(5, 3), "changed 2");
});

/** Records callback order and multiplicity independently of the return. */
const trace = (run: (record: (event: string) => void) => unknown) => {
  const calls: Array<string> = [];
  const record = (event: string) => {
    calls.push(event);
  };
  const value = run(record);
  return { calls, value };
};

await test("Option callbacks run on the same branches as Effect's", () => {
  for (const present of [true, false]) {
    const actual = present ? Options.some(0) : Options.none();
    const expected = present ? EffectOption.some(0) : EffectOption.none();
    const runLocal = (record: (event: string) => void) => {
      const onSome = (value: number) => {
        record("some");
        return label(value);
      };
      const onNone = () => {
        record("none");
        return "missing";
      };
      const next = (value: number) => Options.some(onSome(value));
      return [
        Options.match({ onSome, onNone })(actual),
        valuesOf(Options.map(onSome)(actual)),
        valuesOf(Options.flatMap(next)(actual)),
        contentsOf(fromOption(onNone)(actual)),
      ];
    };
    const runEffect = (record: (event: string) => void) => {
      const onSome = (value: number) => {
        record("some");
        return label(value);
      };
      const onNone = () => {
        record("none");
        return "missing";
      };
      const next = (value: number) => EffectOption.some(onSome(value));
      return [
        EffectOption.match(expected, { onSome, onNone }),
        valuesOf(EffectOption.map(expected, onSome)),
        valuesOf(EffectOption.flatMap(expected, next)),
        contentsOf(EffectResult.fromOption(expected, onNone)),
      ];
    };
    assert.deepEqual(trace(runLocal), trace(runEffect));
  }
});

await test("Result callbacks run on the same branches as Effect's", () => {
  for (const value of [1, -1]) {
    const actual = ours(value);
    const expected = theirs(value);
    const runLocal = (record: (event: string) => void) => {
      const onSuccess = (item: number) => {
        record("success");
        return item;
      };
      const onFailure = (item: number) => {
        record("failure");
        return item;
      };
      const next = (item: number) => succeed(onSuccess(item));
      return [
        match({ onSuccess, onFailure })(actual),
        contentsOf(map(onSuccess)(actual)),
        contentsOf(mapError(onFailure)(actual)),
        contentsOf(flatMap<number, number, number>(next)(actual)),
      ];
    };
    const runEffect = (record: (event: string) => void) => {
      const onSuccess = (item: number) => {
        record("success");
        return item;
      };
      const onFailure = (item: number) => {
        record("failure");
        return item;
      };
      const next = (item: number) => EffectResult.succeed(onSuccess(item));
      return [
        EffectResult.match(expected, { onSuccess, onFailure }),
        contentsOf(EffectResult.map(expected, onSuccess)),
        contentsOf(EffectResult.mapError(expected, onFailure)),
        contentsOf(EffectResult.flatMap(expected, next)),
      ];
    };
    assert.deepEqual(trace(runLocal), trace(runEffect));
  }
});

await test("flow calls each step once in order", () => {
  const steps = (record: (event: string) => void) => {
    const first = (left: number, right: number) => {
      record("first");
      return left - right;
    };
    const second = (value: number) => {
      record("second");
      return label(value);
    };
    return { first, second };
  };
  const runLocal = (record: (event: string) => void) => {
    const { first, second } = steps(record);
    return flow(first, second)(5, 3);
  };
  const runEffect = (record: (event: string) => void) => {
    const { first, second } = steps(record);
    return effectFlow(first, second)(5, 3);
  };
  assert.deepEqual(trace(runLocal), trace(runEffect));
});
