import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import {
  boolean,
  conversion,
  conversionFaults,
  instant,
  integer,
  list,
  number,
  oneOf,
  optional,
  param,
  parse,
  parseLenient,
  route,
  safeParseLenient,
  safeRender,
  text,
} from "../../src/facade/routes/index.ts";

const base = "https://good.example";
const note = route(["n", param("id", text)], { q: text });

/** The text that a call has to write. */
const written = (result: ReturnType<typeof safeRender>): string => {
  assert.ok(result.success, JSON.stringify(result));
  return result.data;
};

/** Every UTF-16 unit, which is every character below U+10000 and each half. */
const units = Array.from({ length: 0x10000 }, (_, unit) =>
  String.fromCharCode(unit),
);

/** Half of a surrogate pair is no character, and no URL can have it. */
const isWhole = (unit: string) => !/\p{Surrogate}/u.test(unit);

/** What a URL cannot have in a name, by the rules of the WHATWG and Hodos. */
const isRefusedInName = (unit: string) =>
  /[/\\]|(?=\p{ASCII})\p{Cc}/u.test(unit);

await test("every character comes back from a query and from a path", () => {
  for (const unit of units) {
    const q = "a" + unit;
    const id = unit + "a";
    const inQuery = safeRender(note, { path: { id: "x" }, query: { q } });
    const inPath = safeRender(note, { path: { id }, query: { q: "" } });
    assert.equal(inQuery.success, isWhole(unit), JSON.stringify(unit));
    assert.equal(
      inPath.success,
      isWhole(unit) && !isRefusedInName(unit),
      JSON.stringify(unit),
    );
    if (inQuery.success) {
      assert.equal(new URL(inQuery.data, base).searchParams.get("q"), q);
      assert.equal(parse(note, inQuery.data).query.q, q);
    }
    if (inPath.success) {
      const { pathname, search } = new URL(inPath.data, base);
      assert.equal(pathname + search, inPath.data);
      assert.equal(parse(note, inPath.data).path.id, id);
    }
  }
});

await test("the lenient reader reads raw characters as a browser does", () => {
  const search = route(["s"], { q: text });
  const isRefused = (unit: string) =>
    /[#%]|(?=\p{ASCII})\p{Cc}/u.test(unit) || !isWhole(unit);
  for (const unit of units) {
    const query = `?q=a${unit}b`;
    const result = safeParseLenient(search, "/s" + query);
    assert.equal(result.success, !isRefused(unit), JSON.stringify(unit));
    if (!result.success) continue;
    const expected = [...new URLSearchParams(query)];
    const { query: found, unknown } = result.data;
    assert.deepEqual([["q", found.q], ...unknown], expected);
  }
});

const full = route(
  ["é", param("id", integer), "x-y", param("tab", oneOf("edit", "a b"))],
  {
    "sort by": text,
    ratio: number,
    on: optional(boolean),
    at: optional(instant),
    tags: optional(list(text)),
    counts: list(integer),
  },
);

const whole = fc.string({ unit: "grapheme" });
const item = fc.string({ unit: "grapheme", minLength: 1 });
const day = fc.date({ noInvalidDate: true });
/** `0` and `-0` are one value to a route, and both are written `0`. */
const plainZero = (value: number) => value + 0;
const values = fc.record({
  path: fc.record({
    id: fc.maxSafeInteger().map(plainZero),
    tab: fc.constantFrom("edit" as const, "a b" as const),
  }),
  query: fc.record(
    {
      "sort by": whole,
      ratio: fc.double({ noNaN: true, noDefaultInfinity: true }).map(plainZero),
      on: fc.boolean(),
      at: day,
      tags: fc.array(item),
      counts: fc.array(fc.maxSafeInteger().map(plainZero)),
    },
    { requiredKeys: ["sort by", "ratio", "counts"] },
  ),
});

/**
 * The same data with the prototype of a plain object, which fast-check
 * varies.
 */
const plain = (input: unknown): unknown => structuredClone(input);

await test("what is written reads back as the same values", async () => {
  await fc.assert(
    fc.property(values, input => {
      const url = written(safeRender(full, input));
      assert.equal(new URL(url, base).href, base + url);
      assert.deepEqual(plain(parse(full, url)), plain(input));
      const { path, query, unknown } = parseLenient(full, url);
      assert.deepEqual(unknown, []);
      assert.deepEqual(plain({ path, query }), plain(input));
      assert.equal(written(safeRender(full, { path, query })), url);
    }),
  );
});

await test("conversionFaults finds the values that change", async () => {
  const cents = conversion<number>({
    read: found => ({ success: true, data: Number(found) }),
    write: value => value.toFixed(2),
  });
  const amount = fc.double({ min: -1e6, max: 1e6, noNaN: true });
  await fc.assert(
    fc.property(fc.array(amount), amounts => {
      const isChanged = (value: number) => Number(value.toFixed(2)) !== value;
      const faults = conversionFaults(cents, amounts);
      assert.deepEqual(
        faults.map(({ value }) => value),
        amounts.filter(isChanged),
      );
    }),
  );
});
