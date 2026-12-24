import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import type { Anchor, Endpoint } from "../../src/facade/index.ts";
import { append, posix } from "../../src/facade/index.ts";
import { partsOf } from "../../test/domain/fixtures.ts";

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];
const endpoints: ReadonlyArray<Endpoint<"posix">> = ["file", "dir"];
const alphabet = ["a", ".", "/"];

/** Node's spelling of a text, with a directory ended as Hodos ends it. */
const nodeSpelling = (endpoint: Endpoint<"posix">, text: string) => {
  const normal = path.posix.normalize(text);
  return endpoint === "dir" && !normal.endsWith("/") ? normal + "/" : normal;
};

await test("what parseLenient accepts, Node normalizes to the same text", () => {
  let level = [""];
  let accepted = 0;
  for (let size = 1; size <= 8; size += 1) {
    const extend = (start: string) => {
      const add = (character: string) => start + character;
      return alphabet.map(add);
    };
    level = level.flatMap(extend);
    for (const text of level) {
      for (const anchor of anchors) {
        for (const endpoint of endpoints) {
          const reading = posix.safeParseLenient(anchor, endpoint, text);
          if (reading.success) {
            accepted += 1;
            assert.equal(
              posix.render(reading.data),
              nodeSpelling(endpoint, text),
              JSON.stringify(text),
            );
          }
        }
      }
    }
  }
  assert.ok(accepted > 1000);
});

const directory = (texts: ReadonlyArray<string>) =>
  posix.directory(texts.map(posix.segment));
const absolute = (texts: ReadonlyArray<string>) =>
  append(posix.root, directory(texts));
const file = (text: string) => posix.file(posix.segment(text));

await test("distinct anchors, endpoints and names render distinctly", () => {
  const words = ["a", "b", "é", "e\u0301", " ", "a\\b", "..."];
  const paths = [posix.root, posix.empty];
  const pathsFor = (word: string) => {
    const relative = file(word);
    return [
      directory([word]),
      absolute([word]),
      relative,
      append(posix.root, relative),
      append(directory(["a"]), relative),
    ];
  };
  const candidates = words.flatMap(pathsFor);
  const distinct = [...paths, ...candidates];
  const parts = distinct.map(partsOf);
  const spellings = distinct.map(posix.render);
  const spellingOfParts = (part: ReturnType<typeof partsOf<"posix">>) =>
    JSON.stringify(part);
  assert.equal(new Set(parts.map(spellingOfParts)).size, distinct.length);
  assert.equal(new Set(spellings).size, distinct.length);
});

await test("nonempty append agrees with Node's POSIX join", () => {
  const words = [["a"], ["é", "b"], ["a\\b", "\n"], ["...", " "]];
  const children = [
    ...words.map(directory),
    file("f"),
    append(directory(["a"]), file("b")),
  ];
  for (const base of [...words.map(directory), ...words.map(absolute)]) {
    for (const child of children) {
      const expected = path.posix.join(posix.render(base), posix.render(child));
      assert.equal(posix.render(append(base, child)), expected);
    }
  }
});
