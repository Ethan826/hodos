import assert from "node:assert/strict";
import type {
  AnyRoute,
  InvalidRoute,
  SafeResult,
} from "../../src/facade/routes/index.ts";
import {
  describeFailure,
  integer,
  list,
  oneOf,
  optional,
  pair,
  param,
  route,
  safeAppend,
  safeParse,
  safeParseLenient,
  safePattern,
  safeRender,
  safeRoute,
  text,
} from "../../src/facade/routes/index.ts";
import { measureWork } from "./cost-measurement.fixtures.ts";

const [workload = "", rawSize, repetitions] = process.argv.slice(2);
const size = Number(rawSize);
assert.ok(Number.isSafeInteger(size) && size > 0);

/** A call to measure, and what it has to give. */
interface Work {
  readonly call: () => unknown;
  readonly expected: unknown;
}

const giving = (call: () => unknown, data: unknown): Work => ({
  call,
  expected: { success: true, data },
});
const failing = (call: () => unknown, error: object): Work => ({
  call,
  expected: { success: false, error },
});

const search = route(["s"], {
  q: optional(text),
  tag: optional(list(text)),
  n: optional(list(integer)),
});

const many = <A>(make: (index: number) => A): ReadonlyArray<A> =>
  Array.from({ length: size }, (_, index) => make(index));

const nameAt = (index: number) => "p" + String(index);
const pairAt = (index: number) => nameAt(index) + "=a";
/**
 * Reads a query. The URL is made once, before the measurement. A copy in each
 * call would cost far more than the reader, and jump at some size.
 */
const read = (query: string) => {
  const url = "/s?" + query;
  return () => safeParseLenient(search, url);
};
const found = (query: object, unknown: ReadonlyArray<unknown> = []) => ({
  path: {},
  query,
  unknown,
});

/** The data of a description that has to be right. */
const made = <R extends AnyRoute>(result: SafeResult<R, InvalidRoute>): R => {
  assert.ok(result.success);
  return result.data;
};

/** As many names in a path as the size, each of them a parameter. */
const longPath = () => many(index => param(nameAt(index), text));
const wideQuery = () =>
  Object.fromEntries(many(index => [nameAt(index), optional(text)]));
const allValues = () => Object.fromEntries(many(i => [nameAt(i), "a"]));
const badNumber = { name: "n", expected: "a whole number" };

const works: Readonly<Record<string, () => Work>> = {
  repeats: () =>
    giving(read("tag=a&".repeat(size)), found({ tag: many(() => "a") })),
  unknown: () =>
    giving(
      read(many(pairAt).join("&")),
      found(
        {},
        many(index => [nameAt(index), "a"]),
      ),
    ),
  ampersands: () => giving(read("&".repeat(size)), found({})),
  equals: () =>
    giving(read("q=" + "=".repeat(size)), found({ q: "=".repeat(size) })),
  pluses: () =>
    giving(read("q=" + "+".repeat(size)), found({ q: " ".repeat(size) })),
  escapes: () =>
    giving(read("q=" + "%C3%A9".repeat(size)), found({ q: "é".repeat(size) })),
  broken: () =>
    failing(read("q=" + "%C3%A9".repeat(size) + "%"), {
      code: "InvalidEncoding",
      index: "/s?q=".length + "%C3%A9".length * size,
    }),
  fragment: () =>
    failing(read("a".repeat(size) + "#"), {
      code: "Fragment",
      index: "/s?".length + size,
    }),
  badItems: () =>
    failing(read("n=x&".repeat(size)), {
      code: "InvalidQuery",
      failures: [{ code: "InvalidValue", ...badNumber, position: 0 }],
    }),
  names: () => {
    const url = "/a".repeat(size);
    return failing(() => safeParseLenient(search, url), {
      code: "NoMatch",
      problem: "otherName",
      position: 0,
    });
  },
  exact: () => {
    const tag = many(() => "é");
    const url = "/s?" + many(() => "tag=%C3%A9").join("&");
    return giving(() => safeParse(search, url), { path: {}, query: { tag } });
  },
  wideRead: () => {
    const wide = made(safeRoute(longPath(), wideQuery()));
    const url = "/a".repeat(size) + "?" + many(pairAt).join("&");
    const values = { path: allValues(), query: allValues() };
    return giving(() => safeParse(wide, url), values);
  },
  wideWrite: () => {
    const wide = made(safeRoute(longPath(), wideQuery()));
    const values = { path: allValues(), query: allValues() };
    const url = "/a".repeat(size) + "?" + many(pairAt).join("&");
    return giving(
      () => Reflect.apply(safeRender, undefined, [wide, values]),
      url,
    );
  },
  write: () => {
    const query = { tag: many(() => "é") };
    const url = "/s?" + many(() => "tag=%C3%A9").join("&");
    return giving(() => safeRender(search, { query }), url);
  },
  describe: () => {
    const path = longPath();
    const query = wideQuery();
    const call = () => safePattern(made(safeRoute(path, query)));
    return giving(call, many(index => "/:" + nameAt(index)).join(""));
  },
  join: () => {
    const first = made(safeRoute(longPath()));
    const second = made(safeRoute([param("last", text)], wideQuery()));
    const call = () => {
      const joined = safeAppend(first, second);
      return joined.success ? safePattern(joined.data) : joined;
    };
    const pattern = many(index => "/:" + nameAt(index)).join("") + "/:last";
    return giving(call, pattern);
  },
  choices: () => {
    const choices = many(nameAt);
    const query = { c: list(oneOf(...choices)) };
    const picked = made(safeRoute(["s"], query));
    const url = "/s?" + choices.map(choice => "c=" + choice).join("&");
    return giving(() => safeParseLenient(picked, url), found({ c: choices }));
  },
  pairs: () => {
    const both = made(safeRoute(["s"], { p: pair(text, integer) }));
    const url = "/s?p=" + "%22".repeat(2 * size + 2) + "%2C7";
    const query = { p: ['"'.repeat(size), 7] };
    return giving(() => safeParse(both, url), { path: {}, query });
  },
  sentence: () => {
    const name = '"'.repeat(size);
    const call = () => ({
      success: true,
      data: describeFailure({ code: "RepeatedName", name }),
    });
    const quotes = String.raw`\u{22}`.repeat(size);
    return giving(call, `The parameter "${quotes}" is declared twice.`);
  },
};

const makeWork = works[workload];
assert.ok(makeWork !== undefined, "unknown workload " + workload);
const { call, expected } = makeWork();
const results: Array<unknown> = [];
/** Keeps the last result alone, and checks it after the measurement. */
const work = () => {
  results[0] = call();
};
const cost = measureWork(work, repetitions);
assert.deepEqual(results, [expected]);
console.log(JSON.stringify(cost));
