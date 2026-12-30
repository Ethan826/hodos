import assert from "node:assert/strict";
import { url, segmentsOf, textOf } from "../../src/facade/index.ts";
import { returns } from "../../test/format/returns.ts";
import { measureWork } from "./cost-measurement.fixtures.ts";

const [operation, workload, rawSize, repetitions] = process.argv.slice(2);
const size = Number(rawSize);
assert.ok(Number.isSafeInteger(size) && size > 0);
assert.ok(workload !== undefined);
assert.ok(
  operation === "render"
    || operation === "parse"
    || operation === "parseLenient",
);

const input = (count: number) => {
  switch (workload) {
    case "names":
      return "a/".repeat(count) + "a";
    case "plain":
      return "a".repeat(count);
    case "encoded":
      return "%C3%A9".repeat(count);
    case "needless":
      return "%41".repeat(count);
    case "percent":
      return "%".repeat(count);
    case "slashes":
      return "a" + "/".repeat(count) + "a";
    case "dots":
      return ".".repeat(count) + "%";
    case "partial":
      return "%E0%A0".repeat(count);
    case "late":
      return "%C3%A9".repeat(count) + "%";
    case "plainBad":
      return "a".repeat(count) + "%";
    default:
      assert.fail("unknown workload " + workload);
  }
};

/** Keeps validation outside the CPU interval so it cannot dilute growth. */
const measureResult = <A>(call: () => A) => {
  let result: A | undefined;
  const work = () => {
    result = call();
  };
  const measure = () => measureWork(work, repetitions);
  const cost = returns(measure);
  assert.ok(result !== undefined, "measured work must produce a result");
  return { cost, result };
};

const checkReading = (
  result: ReturnType<typeof url.safeParse>,
  expected: string,
) => {
  const rejected = [
    "percent",
    "slashes",
    "dots",
    "partial",
    "late",
    "plainBad",
  ].includes(workload);
  if (rejected) {
    assert.ok(!result.success, "refused workload was accepted");
    const failure =
      workload === "slashes"
        ? {
            code: "InvalidName",
            position: 1,
            reason: { code: "EmptySegment" },
          }
        : { code: "InvalidEncoding", position: 0 };
    assert.deepEqual(result.error, failure);
  } else {
    assert.ok(result.success, "accepted workload was refused");
    if (workload === "names") {
      assert.equal(returns(() => segmentsOf(result.data)).length, size + 1);
    } else {
      const first = returns(() => segmentsOf(result.data))[0];
      assert.ok(first !== undefined);
      assert.equal(returns(() => textOf(first)) === expected, true);
    }
  }
};

const reading = (text: string) => {
  const read = operation === "parse" ? url.safeParse : url.safeParseLenient;
  const expected =
    workload === "encoded"
      ? "é".repeat(size)
      : workload === "needless"
        ? "A".repeat(size)
        : text;
  const call = () => read("rel", "noTrailingSlash", text);
  const { cost, result } = measureResult(call);
  checkReading(result, expected);
  return cost;
};

const rendering = (text: string) => {
  const decoded = workload === "encoded" ? ["é".repeat(size)] : text.split("/");
  const directory = returns(() => url.safeDirectoryFrom(decoded));
  assert.ok(directory.success);
  const path = directory.data;
  const expected = text + "/";
  const call = () => url.render(path);
  const { cost, result } = measureResult(call);
  assert.equal(result === expected, true);
  return cost;
};

const text = input(size);
const cost = operation === "render" ? rendering(text) : reading(text);
console.log(JSON.stringify(cost));
