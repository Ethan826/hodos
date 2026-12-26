import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as hodos from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import {
  agree,
  fromEffect,
  fromFpTs,
  fromNeverthrow,
} from "./adapter-results.ts";
import { roles } from "./attack-roles.ts";

// TypeScript refuses every call in this file. A program can still make one
// with a value of type `any`, such as a part of `JSON.parse(body)`. The calls
// go through `Reflect.apply`, which does not check the types of arguments.

/** A function inside an input, which a check has no reason to call. */
const neverCalled = () => assert.fail("the input's own code ran");

/** Values that JavaScript can turn into text, and some that it cannot. */
const notTexts: ReadonlyArray<unknown> = [
  [".."],
  ["a"],
  ["a/b"],
  [],
  undefined,
  null,
  1,
  NaN,
  1n,
  true,
  {},
  { toString: () => ".." },
  { toString: neverCalled },
  Object.create(null),
  new String(".."),
  new String("a"),
  Symbol("a"),
  () => "..",
  new Date(0),
  /a/,
];

/** Values with a length, an iterator or names inside, and no array. */
const notLists: ReadonlyArray<unknown> = [
  "ab",
  "",
  undefined,
  null,
  1,
  true,
  {},
  { length: 1, 0: "a" },
  { map: neverCalled },
  Object.create(Array.prototype),
  new Set(["a"]),
  new Uint8Array(1),
  new String("ab"),
  () => ["a"],
];

/** The fields that a failure in this file can have. */
interface Failure {
  readonly code: string;
  readonly position?: number;
  readonly reason?: { readonly code: string; readonly text?: string };
}

/** A call that must fail, and its failure in the main entry. */
interface Refusal {
  readonly input: ReadonlyArray<unknown>;
  readonly failure: Failure;
}

const notText = { code: "NotText" };

const refusal =
  (failure: Failure, inputOf: (value: unknown) => ReadonlyArray<unknown>) =>
  (value: unknown): Refusal => ({ input: inputOf(value), failure });

const alone = refusal(notText, value => [value]);
const inList = refusal(
  { code: "InvalidName", position: 1, reason: notText },
  value => [["a", value]],
);
/** Puts the value after a hole, which counts towards its position. */
const afterHole = refusal(
  { code: "InvalidName", position: 2, reason: notText },
  value => {
    const list: Array<unknown> = ["a"];
    list[2] = value;
    return [list];
  },
);
/** The first fault wins, whichever of the two kinds it is. */
const beforeDots = refusal(
  { code: "InvalidName", position: 0, reason: notText },
  value => [[value, ".."]],
);
const afterDots = refusal(
  {
    code: "InvalidName",
    position: 0,
    reason: { code: "DotSegment", text: ".." },
  },
  value => [["..", value]],
);
const asList = refusal({ code: "NotAList" }, value => [value]);
const asServer = refusal({ code: "InvalidServer" }, value => [value, "docs"]);
const asShare = refusal(
  { code: "InvalidShareName", reason: notText },
  value => ["server", value],
);

const lists = [
  ...[inList, afterHole, beforeDots, afterDots].flatMap(row =>
    notTexts.map(row),
  ),
  ...notLists.map(asList),
];
const shares = [...notTexts.map(asServer), ...notTexts.map(asShare)];
const names = notTexts.map(alone);

/** The two ends of a path, which `url` calls by other names. */
const endsOf = (target: string) =>
  target === "url" ? ["trailingSlash", "noTrailingSlash"] : ["dir", "file"];

/** Each value in place of a path, for both starts and both ends. */
const paths = (target: string) =>
  ["abs", "rel"].flatMap(anchor =>
    endsOf(target).flatMap(end =>
      notTexts.map(refusal(notText, value => [anchor, end, value])),
    ),
  );

/** The message lists the codes and nothing of the input. */
const messageOf = ({ code, reason }: Failure) =>
  "Hodos refused the input: "
  + (reason === undefined ? code : `${code}, ${reason.code}`);

/** The throwing form of each function that reads text, with its refusals. */
const readers = (target: Exclude<keyof typeof roles, "top">) => ({
  segment: names,
  uploadSegment: names,
  extension: names,
  directoryFrom: lists,
  parse: paths(target),
  parseLenient: paths(target),
  ...(target === "win32" ? { share: shares } : {}),
});

/** Applies a function without a check of its arguments' types. */
const apply = (read: unknown, input: ReadonlyArray<unknown>): unknown => {
  assert.ok(typeof read === "function");
  return Reflect.apply(read, undefined, input);
};

/** Calls a reader, which gives a result of some kind, by its name. */
const call = (module: object, name: string, input: ReadonlyArray<unknown>) =>
  resultOf(apply(Reflect.get(module, name), input));

const resultOf = (result: unknown): object => {
  assert.ok(typeof result === "object" && result !== null);
  return result;
};

const safeName = (name: string) =>
  "safe" + name.charAt(0).toUpperCase() + name.slice(1);

/** Calls a reader of fp-ts, whose path readers take their text later. */
const callFpTs = (
  target: keyof typeof fpTsModules,
  name: string,
  input: ReadonlyArray<unknown>,
) => {
  const { module, provider } = fpTsModules[target];
  if (!name.startsWith("parse")) return call(module, name, input);
  const [anchor, endpoint, text] = input;
  const reader = apply(Reflect.get(module, name), [anchor, endpoint]);
  const read = apply(reader, [text]);
  return resultOf(provider === undefined ? read : apply(read, [provider]));
};

const fpTsModules = {
  posix: { module: forFpTs.posix, provider: undefined },
  win32: { module: forFpTs.win32, provider: undefined },
  url: { module: forFpTs.url, provider: undefined },
  posixPaths: {
    module: forFpTs.native,
    provider: forFpTs.PosixPathsProvider,
  },
  win32Paths: {
    module: forFpTs.native,
    provider: forFpTs.Win32PathsProvider,
  },
};

/** The names of the functions that read text, by the table of roles. */
const textReadersOf = (table: Readonly<Record<string, string>>) =>
  Object.entries(table)
    .filter(([, role]) => role !== "no text")
    .map(([name]) => name)
    .sort();

for (const target of [
  "posix",
  "win32",
  "url",
  "posixPaths",
  "win32Paths",
] as const) {
  const refusals = Object.entries(readers(target));

  await test(target + " refuses input of the wrong type", () => {
    for (const [name, rows] of refusals) {
      for (const [row, { input, failure }] of rows.entries()) {
        const label = `${target}.${name}, row ${String(row)}`;
        const safe = call(hodos[target], safeName(name), input);
        assert.deepEqual(safe, { success: false, error: failure }, label);
        const plain = () => call(hodos[target], name, input);
        assert.throws(
          plain,
          { name: "Error", message: messageOf(failure), cause: failure },
          label,
        );
      }
    }
  });

  await test(target + " adapters refuse it with the same failure", () => {
    for (const [name, rows] of refusals) {
      for (const [row, { input, failure }] of rows.entries()) {
        agree(`${target}.${name}, row ${String(row)}`, { error: failure }, [
          fromEffect(call(forEffect[target], name, input)),
          fromFpTs(callFpTs(target, name, input)),
          fromNeverthrow(call(forNeverthrow[target], name, input)),
        ]);
      }
    }
  });

  await test(target + " has rows for every function that reads text", () => {
    const tested = refusals.flatMap(([name]) => [name, safeName(name)]);
    assert.deepEqual(tested.sort(), textReadersOf(roles[target]));
  });
}

await test("no function outside the targets reads text", () => {
  assert.deepEqual(textReadersOf(roles.top), []);
});
