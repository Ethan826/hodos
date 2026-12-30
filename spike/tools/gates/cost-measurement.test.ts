import assert from "node:assert/strict";
import { test } from "node:test";
import { measureWork, minimumCpu } from "./cost-measurement.fixtures.ts";

await test("calibration reports the number of calls it made", () => {
  let calls = 0;
  const work = () => {
    calls += 1;
  };
  const measured = measureWork(work, "calibrate");
  assert.ok(calls > 1, "calibration must repeat short work");
  assert.equal(measured.repetitions, calls);
  assert.ok(measured.cpu >= minimumCpu);
});

await test("replay performs and reports every requested call", () => {
  let calls = 0;
  const work = () => {
    calls += 1;
  };
  const requested = 7;
  const measured = measureWork(work, String(requested));
  assert.equal(calls, requested);
  assert.equal(measured.repetitions, calls);
});

await test("replay refuses invalid counts before calling work", () => {
  for (const requested of [undefined, "0", "-3", "1.5", "07", "1e1"]) {
    let calls = 0;
    const work = () => {
      calls += 1;
    };
    const measure = () => measureWork(work, requested);
    const label = `repetition count ${String(requested)}`;
    assert.throws(
      measure,
      {
        name: "AssertionError",
        message: /invalid repetition count/u,
      },
      label,
    );
    assert.equal(calls, 0, label);
  }
});
