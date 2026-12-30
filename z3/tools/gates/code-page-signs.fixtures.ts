import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Conversion } from "../../test/facade/code-pages.fixtures.ts";

const recording = new URL("./code-page-signs.txt", import.meta.url);
const hexadecimal = 16;
const emptyText = "";
const row =
  /^[%~0-9a-fu-] [0-9a-f]{4}(?:,[0-9a-f]{4})* [1-9]\d*(?:,[1-9]\d*)*$/iu;

/**
 * One line has a result, the characters that become it, and the code pages
 * where they do. The characters are hexadecimal, as in `- 2552,255b,255c 1251`.
 */
const conversionsOf = (line: string): ReadonlyArray<Conversion> => {
  assert.match(line, row);
  const [result, characters, pages] = line.split(" ");
  assert.ok(result !== undefined && characters !== undefined, line);
  assert.ok(pages !== undefined, line);
  const codePages = pages.split(",").map(Number);
  const toConversion = (code: string): Conversion => ({
    character: String.fromCharCode(Number.parseInt(code, hexadecimal)),
    result,
    pages: codePages,
  });
  return characters.split(",").map(toConversion);
};

/**
 * The characters from U+0080 to U+FFFF that became `~`, `-`, `%`, a digit, a
 * letter from A to F or a `u` on a code page. Windows Server 2025 and Windows
 * 11 on ARM gave the same answers for 137 code pages on 2026-12-27. The test
 * on real Windows asks them again.
 */
export const signConversions: ReadonlyArray<Conversion> = readFileSync(
  recording,
  "utf8",
)
  .replace(/\r?\n$/u, emptyText)
  .split(/\r?\n/u)
  .flatMap(conversionsOf);
