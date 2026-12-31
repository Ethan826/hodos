import assert from "node:assert/strict";
import { test } from "node:test";
import type { NamedTree, Segment } from "../../src/facade/zipper/index.ts";
import { traverseAsync, tree, zipper } from "../../src/facade/zipper/index.ts";
import { posix } from "../../src/facade/index.ts";

// Which calls start around a failure, as an exact list. A step can throw,
// return a promise that is rejected already, or return one that is rejected
// later. Only the first of these can be known at once.

/** Seven entries, with the values 0 to 6 in the order of the tree. */
const focused = zipper(
  tree(
    "posix",
    0,
    [1, 2, 3, 4, 5, 6].map((value): NamedTree<Segment<"posix">, number> => [
      posix.segment(String(value)),
      tree("posix", value),
    ]),
  ),
);
const last = 6;
const upTo = (end: number) =>
  Array.from({ length: Math.min(end, last) + 1 }, (_, value) => value);

const pause = async (turns: number) => {
  for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
};

/** Runs a traversal to its end, and long enough to see a late call. */
const run = async (
  answer: (value: number) => Promise<number>,
  concurrency: number,
  meanwhile: () => void = () => undefined,
) => {
  const called: Array<number> = [];
  const step = (value: number) => {
    called.push(value);
    return answer(value);
  };
  const running = Promise.allSettled([
    traverseAsync(focused, step, { concurrency }),
  ]);
  await pause(5);
  meanwhile();
  const [outcome] = await running;
  await pause(500);
  assert.ok(outcome.status === "rejected");
  return { called, reason: String(outcome.reason) };
};

const errorAt = (value: number) => new Error(`E${String(value)}`);

const failures = {
  throws: (value: number): Promise<number> => assert.fail(errorAt(value)),
  "is rejected already": (value: number) =>
    Promise.reject<number>(errorAt(value)),
  "is rejected later": async (value: number) => {
    await pause(20);
    return Promise.reject<number>(errorAt(value));
  },
};

const cases = Object.entries(failures).flatMap(([title, fail]) =>
  [0, 3, last].flatMap(bad =>
    [1, 2, 3, Infinity].map(limit => ({ title, fail, bad, limit })),
  ),
);

const titleOf = (title: string, bad: number, limit: number) =>
  `entry ${String(bad)} ${title}, limit ${String(limit)}`;

for (const { title, fail, bad, limit } of cases)
  await test(titleOf(title, bad, limit), async () => {
    // Those before it succeed at once. Those after it run for long.
    const answer = (value: number) => {
      if (value === bad) return fail(value);
      return value < bad
        ? Promise.resolve(value)
        : pause(100).then(() => value);
    };
    const { called, reason } = await run(answer, limit);
    // After a throw nothing starts. A rejection is known a moment later,
    // so the other places can be taken, and no more than those.
    const others = title === "throws" ? 0 : limit - 1;
    assert.deepEqual(called, upTo(bad + others));
    assert.equal(reason, `Error: E${String(bad)}`);
  });

await test("a throw is reported before a rejection not yet known", async () => {
  const answer = (value: number) =>
    value === 0
      ? failures["is rejected already"](value)
      : failures.throws(value);
  assert.deepEqual(await run(answer, 2), {
    called: [0, 1],
    reason: "Error: E1",
  });
});

/** Promises for the first two entries that a test ends by itself. */
const controlled = () => {
  const ends: Array<{ succeed: () => void; refuse: () => void }> = [];
  const promises = [0, 1].map(
    value =>
      new Promise<number>((resolve, reject) => {
        ends.push({
          succeed: () => {
            resolve(value);
          },
          refuse: () => {
            reject(errorAt(value));
          },
        });
      }),
  );
  const [zero, one] = ends;
  assert.ok(zero !== undefined && one !== undefined);
  return { promises, zero, one };
};

await test("a rejection before a success stops the next call", async () => {
  const { promises, zero, one } = controlled();
  const answer = (value: number) => promises[value] ?? Promise.resolve(value);
  const result = await run(answer, 2, () => {
    one.refuse();
    zero.succeed();
  });
  assert.deepEqual(result, { called: [0, 1], reason: "Error: E1" });
});

await test("a success before a rejection starts one more call", async () => {
  const { promises, zero, one } = controlled();
  const answer = (value: number) => promises[value] ?? Promise.resolve(value);
  const both = () => {
    zero.succeed();
    one.refuse();
  };
  const result = await run(answer, 2, both);
  assert.deepEqual(result, { called: [0, 1, 2], reason: "Error: E1" });
});

await test("a throw in that one more call is what is reported", async () => {
  const { promises, zero, one } = controlled();
  const answer = (value: number) => promises[value] ?? failures.throws(value);
  const result = await run(answer, 2, () => {
    zero.succeed();
    one.refuse();
  });
  assert.deepEqual(result, { called: [0, 1, 2], reason: "Error: E2" });
});

await test("a promise subclass can report the first rejection", async () => {
  class DerivedPromise extends Promise<number> {}
  const answer = (value: number) =>
    value === 0
      ? DerivedPromise.reject<number>(errorAt(value))
      : Promise.reject<number>(errorAt(value));
  assert.deepEqual(await run(answer, 2), {
    called: [0, 1],
    reason: "Error: E0",
  });
});
