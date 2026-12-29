import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as effectRoutes from "../../src/facade/effect/routes/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as fpTsRoutes from "../../src/facade/fp-ts/routes/index.ts";
import type { SafeResult } from "../../src/facade/index.ts";
import * as main from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import * as neverthrowRoutes from "../../src/facade/neverthrow/routes/index.ts";
import * as routes from "../../src/facade/routes/index.ts";
import * as effectZippers from "../../src/facade/effect/zipper/index.ts";
import * as fpTsZippers from "../../src/facade/fp-ts/zipper/index.ts";
import * as neverZippers from "../../src/facade/neverthrow/zipper/index.ts";
import * as zippers from "../../src/facade/zipper/index.ts";
import { dataOrThrow } from "../../src/facade/throwing.ts";
import { repository } from "./lint-fixtures.ts";
import type { Table } from "./untyped-calls.fixtures.ts";
import {
  constant,
  foreign,
  inspectEntry,
  parameter,
  takes,
} from "./untyped-calls.fixtures.ts";
import { permanentExceptions } from "./untyped-faults.fixtures.ts";
import { routeTables } from "./untyped-routes.fixtures.ts";
import { tables } from "./untyped-tables.fixtures.ts";
import { wrongRouteValues, wrongValues } from "./untyped-values.fixtures.ts";
import { zipperTables } from "./untyped-zippers.fixtures.ts";

// TypeScript refuses the calls that this gate makes. A program can still make
// them with a value of type `any`, such as a part of `JSON.parse(body)`. The
// gate calls every function of the twelve entries with a wrong value in each
// argument. Hodos has to answer with one of its failures each time.
//
// The gate cannot find a wrong value that the list in
// `untyped-values.fixtures.ts` lacks, or two arguments that are only wrong
// together. It does not run values with code of their own, such as a `Proxy`.
// It also misses a wrong value inside another, such as a wrong `id` in the
// values of a route. The sweep in `test/facade/route-wrong-values.test.ts`
// passes those.

const entries = {
  ".": main,
  "./effect": forEffect,
  "./fp-ts": forFpTs,
  "./neverthrow": forNeverthrow,
};
const routeEntries = {
  "./effect/routes": effectRoutes,
  "./fp-ts/routes": fpTsRoutes,
  "./neverthrow/routes": neverthrowRoutes,
  "./routes": routes,
};
const zipperEntries = {
  "./effect/zipper": effectZippers,
  "./fp-ts/zipper": fpTsZippers,
  "./neverthrow/zipper": neverZippers,
  "./zipper": zippers,
};

/** The names under `exports` in package.json. */
const packageEntries = (): ReadonlyArray<string> => {
  const text = readFileSync(join(repository, "package.json"), "utf8");
  const manifest: unknown = JSON.parse(text);
  assert.ok(typeof manifest === "object" && manifest !== null);
  const listed: unknown = Reflect.get(manifest, "exports");
  assert.ok(typeof listed === "object" && listed !== null);
  return Object.keys(listed);
};

await test("the gate reads every entry of the package", () => {
  const listed = Object.keys({
    ...entries,
    ...routeEntries,
    ...zipperEntries,
  });
  assert.deepEqual(packageEntries(), listed);
  assert.deepEqual(
    Object.keys({ ...tables, ...routeTables, ...zipperTables }),
    listed,
  );
});

await test("every function refuses wrong values with a failure", () => {
  const inspect = (entry: keyof typeof entries) =>
    inspectEntry(entry, entries[entry], tables[entry], wrongValues);
  const inspectRoutes = (entry: keyof typeof routeEntries) =>
    inspectEntry(
      entry,
      routeEntries[entry],
      routeTables[entry],
      wrongRouteValues,
    );
  const inspectZippers = (entry: keyof typeof zipperEntries) =>
    inspectEntry(entry, zipperEntries[entry], zipperTables[entry], wrongValues);
  const reports = [
    inspect("."),
    inspect("./effect"),
    inspect("./fp-ts"),
    inspect("./neverthrow"),
    inspectRoutes("./effect/routes"),
    inspectRoutes("./fp-ts/routes"),
    inspectRoutes("./neverthrow/routes"),
    inspectRoutes("./routes"),
    inspectZippers("./effect/zipper"),
    inspectZippers("./fp-ts/zipper"),
    inspectZippers("./neverthrow/zipper"),
    inspectZippers("./zipper"),
  ];
  const findings = reports.flatMap(report => report.findings);
  assert.deepEqual([...findings].sort(), [...permanentExceptions].sort());
  const functions = reports.map(report => report.functions);
  assert.deepEqual(functions, [94, 81, 60, 63, 19, 19, 19, 24, 21, 33, 23, 25]);
  const calls = reports.reduce((sum, report) => sum + report.calls, 0);
  assert.ok(calls > 25_000, `only ${String(calls)} calls`);
});

const isText = (value: unknown) => typeof value === "string";
const text = parameter("text", "a", ["NotText"], isText);
const refuse = (code: "NotText" | "NotAName") =>
  ({ success: false, error: { code } }) as const;
type Refusal = ReturnType<typeof refuse>["error"];
const readText = (input: unknown): SafeResult<string, Refusal> =>
  typeof input === "string"
    ? { success: true, data: input }
    : refuse("NotText");

/** The findings for one export called `read`. */
const findingsFor = (read: unknown, table: Table = { read: takes([text]) }) =>
  inspectEntry("fixture", { read }, table, { undefined, seven: 7 }).findings;

await test("a function that refuses wrong values has no finding", () => {
  assert.deepEqual(findingsFor(readText), []);
  const throwing = (input: unknown) => dataOrThrow(readText(input));
  assert.deepEqual(findingsFor(throwing), []);
});

/** Each function answers a wrong value in a way that the gate refuses. */
const badAnswers: ReadonlyArray<
  readonly [title: string, wrong: (input: unknown) => unknown, answer: RegExp]
> = [
  [
    "a TypeError",
    () => Object.defineProperty(Object.freeze({}), "a", {}),
    /text: threw TypeError for undefined and seven/u,
  ],
  [
    "an Error without a failure",
    () => readFileSync(join(repository, "no such file")),
    /text: threw Error for undefined and seven/u,
  ],
  [
    "a TypeError that has a failure as its cause",
    () => assert.fail(new TypeError("no", { cause: { code: "NotText" } })),
    /text: threw TypeError for undefined and seven/u,
  ],
  ["a text", String, /text: gave '7' for seven/u],
  [
    "a success",
    data => ({ success: true, data }),
    /text: gave \{ success: true, data: 7 \} for seven/u,
  ],
  [
    "a success with a failure code alongside its data",
    data => ({ success: true, data, error: { code: "NotText" } }),
    /text: gave .*success: true.* for seven/u,
  ],
  [
    "a failure with another code",
    () => refuse("NotAName"),
    /text: gave .*NotAName/u,
  ],
  [
    "a failure without a code",
    () => ({ success: false, error: "NotText" }),
    /text: gave/u,
  ],
  [
    "a failure that puts the expected code in a tag instead",
    () => ({ success: false, error: { _tag: "NotText" } }),
    /text: gave .*NotText/u,
  ],
];

for (const [title, wrong, answer] of badAnswers) {
  await test("the gate refuses " + title, () => {
    const read = (input: unknown) =>
      typeof input === "string" ? input : wrong(input);
    assert.match(findingsFor(read).join("\n"), answer);
  });
}

await test("the gate refuses a function whose right call fails", () => {
  const always = () => refuse("NotText");
  assert.match(findingsFor(always).join("\n"), /the right values: gave/u);
});

await test("the gate refuses an export that the table lacks", () => {
  const table = { read: takes([text]) };
  const module = { read: readText, added: readText };
  const { findings } = inspectEntry("fixture", module, table, {});
  assert.deepEqual(findings, ["fixture.added: no row in the table"]);
  const nested = { group: { read: readText, added: 1 } };
  assert.deepEqual(
    inspectEntry("fixture", nested, { group: table }, {}).findings,
    ["fixture.group.added: no row in the table"],
  );
});

await test("the gate refuses a row whose export is gone", () => {
  assert.deepEqual(
    inspectEntry(
      "fixture",
      { a: 1 },
      {
        a: constant,
        read: takes([text]),
      },
      {},
    ).findings,
    ["fixture.read: no such export"],
  );
});

await test("the gate refuses an entry with no exports", () => {
  assert.deepEqual(inspectEntry("fixture", {}, {}, {}).findings, [
    "fixture: no exports",
  ]);
  assert.deepEqual(
    inspectEntry("fixture", { group: {} }, { group: {} }, {}).findings,
    ["fixture.group: no exports"],
  );
});

await test("a function cannot pass as a constant", () => {
  const table = { read: constant };
  const found = ["fixture.read: a function in the row of a constant"];
  assert.deepEqual(findingsFor(readText, table), found);
  assert.deepEqual(findingsFor({ equals: readText }, table), found);
  assert.deepEqual(findingsFor("a", table), []);
});

await test("an export of another library is what its row says", () => {
  const isSeven = (value: unknown) => value === 7;
  const table = { read: foreign(isSeven) };
  assert.deepEqual(findingsFor(7, table), []);
  assert.deepEqual(findingsFor(readText, table), [
    "fixture.read: not what the table says",
  ]);
});

await test("each later call of a curried function is checked", () => {
  const name = parameter("name", "b", ["NotAName"], value => value === "b");
  const table = { read: takes([text], [name]) };
  const careless = (first: unknown) =>
    typeof first === "string" ? String : refuse("NotText");
  assert.match(
    findingsFor(careless, table).join("\n"),
    /name: gave '7' for seven/u,
  );
  const careful = (first: unknown) =>
    typeof first === "string"
      ? (second: unknown) => (second === "b" ? second : refuse("NotAName"))
      : refuse("NotText");
  assert.deepEqual(findingsFor(careful, table), []);
});
