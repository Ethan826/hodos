import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import type { Anchor, Endpoint } from "../../src/facade/index.ts";
import { win32 } from "../../src/facade/index.ts";

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];
const endpoints: ReadonlyArray<Endpoint<"win32">> = ["file", "dir"];
const alphabet = ["a", ".", "\\", "/", "c:"];

/**
 * Node's spelling with the drive letter capitalized and the directory end
 * added. Node resolves parent names, so this comparison on accepted texts
 * relies on the independent grammar test to check refusal of traversal.
 */
const nodeSpelling = (endpoint: Endpoint<"win32">, text: string) => {
  const raise = (letter: string) => letter.toUpperCase();
  const normal = path.win32.normalize(text).replace(/^[a-z](?=:)/u, raise);
  return endpoint === "dir" && !normal.endsWith("\\") ? normal + "\\" : normal;
};

/** Texts of up to `length` pieces, alone and after each kind of root. */
const textsUpTo = (length: number) => {
  let level = [""];
  const texts: Array<string> = [];
  for (let size = 1; size <= length; size += 1) {
    const extend = (start: string) => {
      const add = (piece: string) => start + piece;
      return alphabet.map(add);
    };
    level = level.flatMap(extend);
    texts.push(...level);
  }
  const underRoots = (text: string) => [
    text,
    "C:\\" + text,
    "\\\\s\\d\\" + text,
    "//s/d/" + text,
  ];
  return texts.flatMap(underRoots);
};

await test("what win32.parseLenient accepts, Node spells the same way", () => {
  let accepted = 0;
  for (const text of textsUpTo(5)) {
    for (const anchor of anchors) {
      for (const endpoint of endpoints) {
        const reading = win32.safeParseLenient(anchor, endpoint, text);
        if (reading.success) {
          accepted += 1;
          assert.equal(
            win32.render(reading.data),
            nodeSpelling(endpoint, text),
            JSON.stringify(text),
          );
          assert.equal(path.win32.isAbsolute(text), anchor === "abs", text);
        }
      }
    }
  }
  assert.ok(accepted > 1000);
});
