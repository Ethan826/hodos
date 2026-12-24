import assert from "node:assert/strict";
import { test } from "node:test";
import * as posix from "../../src/domain/posix.ts";
import { shortTexts, win32 } from "./fixtures.ts";

/** Every UTF-16 unit, alone and on each side of a letter. */
const unitTexts = () => {
  const texts: Array<string> = [];
  for (let unit = 0; unit <= 0xffff; unit += 1) {
    const character = String.fromCharCode(unit);
    texts.push(character, "a" + character, character + "a");
  }
  return texts;
};

await test("every valid Windows name is a valid POSIX name", () => {
  const special = [
    "a",
    ".",
    " ",
    "/",
    "\\",
    "\0",
    ":",
    "\u0001",
    "\ud800",
    "\udc00",
  ];
  const more = ["a", ".", " ", "<", ">", '"', "|", "?", "*", "¹", "²", "³"];
  let accepted = 0;
  const inputs = unitTexts().concat(
    shortTexts(special, 4),
    shortTexts(more, 3),
  );
  for (const text of inputs) {
    if ("success" in win32.segment(text)) {
      accepted += 1;
      const message = JSON.stringify(text);
      assert.equal("success" in posix.segment(text), true, message);
    }
  }
  assert.ok(accepted > 100_000);
});
