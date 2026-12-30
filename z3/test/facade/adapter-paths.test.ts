import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import * as hodos from "../../src/facade/index.ts";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";

import {
  agree,
  fromEffect,
  fromFpTs,
  fromMain,
  fromNeverthrow,
  texts,
} from "./adapter-results.ts";

type Reader = (text: string) => object;
type MainReader = (text: string) => hodos.SafeResult<unknown, unknown>;

const compareReaders =
  (main: MainReader, effect: Reader, fpTs: Reader, neverthrow: Reader) =>
  (text: string) => {
    agree(JSON.stringify(text), fromMain(main(text)), [
      fromEffect(effect(text)),
      fromFpTs(fpTs(text)),
      fromNeverthrow(neverthrow(text)),
    ]);
  };

const readers = <T extends "posix" | "win32" | "url">(
  target: T,
  endpoint: hodos.Endpoint<T>,
  examples: ReadonlyArray<string>,
  main: {
    readonly safeParse: (
      anchor: "abs",
      end: hodos.Endpoint<T>,
      text: string,
    ) => ReturnType<MainReader>;
    readonly safeParseLenient: (
      anchor: "abs",
      end: hodos.Endpoint<T>,
      text: string,
    ) => ReturnType<MainReader>;
  },
  effect: {
    readonly parse: (
      anchor: "abs",
      end: hodos.Endpoint<T>,
      text: string,
    ) => object;
    readonly parseLenient: (
      anchor: "abs",
      end: hodos.Endpoint<T>,
      text: string,
    ) => object;
  },
  fpTs: {
    readonly parse: (anchor: "abs", end: hodos.Endpoint<T>) => Reader;
    readonly parseLenient: (anchor: "abs", end: hodos.Endpoint<T>) => Reader;
  },
  neverthrow: typeof effect,
) =>
  test(`${target} strict and lenient readers match`, async () => {
    const check = (text: string) => {
      const strict = compareReaders(
        value => main.safeParse("abs", endpoint, value),
        value => effect.parse("abs", endpoint, value),
        fpTs.parse("abs", endpoint),
        value => neverthrow.parse("abs", endpoint, value),
      );
      const lenient = compareReaders(
        value => main.safeParseLenient("abs", endpoint, value),
        value => effect.parseLenient("abs", endpoint, value),
        fpTs.parseLenient("abs", endpoint),
        value => neverthrow.parseLenient("abs", endpoint, value),
      );
      strict(text);
      lenient(text);
    };
    for (const example of examples) check(example);
    await fc.assert(fc.property(texts, check), { numRuns: 1000 });
  });

await readers(
  "posix",
  "dir",
  ["/a//b", "/a/", "/a/../", "//a", "a/"],
  hodos.posix,
  forEffect.posix,
  forFpTs.posix,
  forNeverthrow.posix,
);
await readers(
  "win32",
  "dir",
  ["c:/a", "C:\\a\\", "C:\\a\\NUL\\", "/a/"],
  hodos.win32,
  forEffect.win32,
  forFpTs.win32,
  forNeverthrow.win32,
);
await readers(
  "url",
  "trailingSlash",
  ["/%61/", "/%20/", "/%2E%2E/", "/%FG/"],
  hodos.url,
  forEffect.url,
  forFpTs.url,
  forNeverthrow.url,
);

const systems = [
  ["posixPaths", forFpTs.PosixPathsProvider, "/a/", "/a", "/a/../"],
  ["win32Paths", forFpTs.Win32PathsProvider, "C:\\a\\", "c:/a", "C:\\a\\..\\"],
] as const;

await test("every adapter supplies the main entry's path service", async () => {
  const check = (text: string) => {
    for (const [system, provider] of systems) {
      const main = hodos[system].safeParse("abs", "dir", text);
      agree(text, fromMain(main), [
        fromEffect(forEffect[system].parse("abs", "dir", text)),
        fromFpTs(forFpTs.native.parse("abs", "dir")(text)(provider)),
        fromNeverthrow(forNeverthrow[system].parse("abs", "dir", text)),
      ]);
      agree(
        text,
        fromMain(hodos[system].safeParseLenient("abs", "dir", text)),
        [
          fromEffect(forEffect[system].parseLenient("abs", "dir", text)),
          fromFpTs(forFpTs.native.parseLenient("abs", "dir")(text)(provider)),
          fromNeverthrow(
            forNeverthrow[system].parseLenient("abs", "dir", text),
          ),
        ],
      );
      if (!main.success) continue;
      for (const [writer, writes] of systems)
        agree(text, fromMain(hodos[writer].safeRender(main.data)), [
          fromEffect(forEffect[writer].render(main.data)),
          fromFpTs(forFpTs.native.render(main.data)(writes)),
          fromNeverthrow(forNeverthrow[writer].render(main.data)),
        ]);
    }
  };
  for (const [system, , canonical, alternative, invalid] of systems) {
    assert.ok(hodos[system].safeParse("abs", "dir", canonical).success);
    assert.ok(!hodos[system].safeParse("abs", "dir", alternative).success);
    assert.ok(
      hodos[system].safeParseLenient("abs", "dir", alternative).success,
    );
    for (const text of [canonical, alternative, invalid, ""]) check(text);
  }
  await fc.assert(fc.property(texts, check), { numRuns: 1000 });
});
