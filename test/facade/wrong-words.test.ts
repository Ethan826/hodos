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

// TypeScript refuses the wrong words in this file, so the calls go through
// `Reflect.apply`. A failure names the word that was expected only when that
// word is one that the function takes. Any other value came from outside, and
// a failure holds no text from outside.

const neverCalled = () => assert.fail("the input's own code ran");

/** Values that are no anchor and no endpoint of any target. */
const wrongWords: ReadonlyArray<unknown> = [
  "up",
  "",
  "ABS",
  "Dir",
  " rel",
  "toString",
  "constructor",
  "__proto__",
  undefined,
  null,
  0,
  1n,
  true,
  Symbol("abs"),
  ["abs"],
  ["dir"],
  {},
  { toString: neverCalled },
  { valueOf: neverCalled },
  Object.create(null),
  new String("abs"),
  new String("dir"),
  () => "abs",
];

/** The two ends of each target, and the two that belong to other targets. */
const nativeEnds = ["dir", "file"];
const urlEnds = ["trailingSlash", "noTrailingSlash"];
const targets = [
  { target: "posix", ends: nativeEnds, others: urlEnds },
  { target: "win32", ends: nativeEnds, others: urlEnds },
  { target: "url", ends: urlEnds, others: nativeEnds },
  { target: "posixPaths", ends: nativeEnds, others: urlEnds },
  { target: "win32Paths", ends: nativeEnds, others: urlEnds },
] as const;

/** Calls a function without a check of its arguments' types. */
const apply = (read: unknown, input: ReadonlyArray<unknown>): unknown => {
  assert.ok(typeof read === "function");
  return Reflect.apply(read, undefined, input);
};

/** Calls a function that gives a result of some kind, by its name. */
const call = (module: object, name: string, input: ReadonlyArray<unknown>) => {
  const result = apply(Reflect.get(module, name), input);
  assert.ok(typeof result === "object" && result !== null);
  return result;
};

/** The three adapters read the words as the main entry does. */
const adapterAnswers = (
  target: (typeof targets)[number]["target"],
  name: string,
  input: ReadonlyArray<unknown>,
) => {
  const [anchor, endpoint, text] = input;
  const services = {
    posixPaths: forFpTs.PosixPathsProvider,
    win32Paths: forFpTs.Win32PathsProvider,
  };
  const isService = target === "posixPaths" || target === "win32Paths";
  const module = isService ? forFpTs.native : forFpTs[target];
  const read = apply(Reflect.get(module, name), [anchor, endpoint]);
  const either = isService
    ? apply(apply(read, [text]), [services[target]])
    : apply(read, [text]);
  assert.ok(typeof either === "object" && either !== null);
  return [
    fromEffect(call(forEffect[target], name, input)),
    fromFpTs(either),
    fromNeverthrow(call(forNeverthrow[target], name, input)),
  ] as const;
};

for (const { target, ends, others } of targets) {
  const check = (input: ReadonlyArray<unknown>, failure: object) => {
    for (const name of ["parse", "parseLenient"]) {
      const safeName = "safeP" + name.slice(1);
      const label = `${target}.${name} ${String(input[2])}`;
      const safe = call(hodos[target], safeName, input);
      assert.deepEqual(safe, { success: false, error: failure }, label);
      const plain = () => apply(Reflect.get(hodos[target], name), input);
      assert.throws(plain, { name: "Error", cause: failure }, label);
      const answers = adapterAnswers(target, name, input);
      agree(label, { error: failure }, answers);
    }
  };

  await test(target + " does not repeat a word that is no anchor", () => {
    for (const word of [...wrongWords, ...ends, ...others]) {
      for (const end of ends) check([word, end, "a"], { code: "WrongAnchor" });
    }
  });

  await test(target + " does not repeat a word that is no endpoint", () => {
    for (const word of [...wrongWords, ...others, "abs", "rel"]) {
      check(["rel", word, "a"], { code: "WrongEndpoint" });
    }
  });

  await test(target + " still names a right word", () => {
    const [directory, file] = ends;
    const separator = target.startsWith("win32") ? "\\" : "/";
    check(["abs", file, "a"], { code: "WrongAnchor", expected: "abs" });
    const onRoot = target.startsWith("win32") ? "C:\\a" : "/a";
    check(["rel", file, onRoot], { code: "WrongAnchor", expected: "rel" });
    check(["rel", file, "a" + separator], {
      code: "WrongEndpoint",
      expected: file,
    });
    // The lenient reader adds the final separator, so only `safeParse` says it.
    assert.deepEqual(
      call(hodos[target], "safeParse", ["rel", directory, "a"]),
      {
        success: false,
        error: { code: "WrongEndpoint", expected: directory },
      },
    );
  });
}
