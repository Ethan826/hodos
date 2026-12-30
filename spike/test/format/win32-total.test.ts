import assert from "node:assert/strict";
import { test } from "node:test";
import { compose } from "../../src/domain/path.ts";
import { rootWordsOf } from "../../src/format/root-words.ts";
import type { Segment } from "../../src/domain/segment.ts";
import type { DriveLetter } from "../../src/domain/drive-letter.ts";
import { parseLenient } from "../../src/format/win32-lenient.ts";
import { parse } from "../../src/format/win32-parse.ts";
import { render } from "../../src/format/win32-render.ts";
import { name, win32 } from "../domain/fixtures.ts";

/** Every drive letter, including the boundaries of its closed vocabulary. */
const letters: ReadonlyArray<DriveLetter> = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
];

await test("every drive letter is written and read without throwing", () => {
  for (const letter of letters) {
    const check = () => {
      const drive = win32.drive(letter);
      const spelling = letter + ":\\";
      assert.equal(render(drive), spelling);
      const parsed = parse("abs", "dir", spelling);
      assert.ok("success" in parsed);
      assert.deepEqual(rootWordsOf(parsed.success), [letter + ":"]);
    };
    assert.doesNotThrow(check);
  }
});

await test("Windows readers and writers are total on 200,000 names", () => {
  const size = 200_000;
  const segment = name(win32, "a");
  const check = () => {
    const names = Array<Segment<"win32">>(size).fill(segment);
    const directory = win32.directory(names);
    const file = win32.file(segment);
    const joined = compose(directory, file);
    const shared = win32.share("Server", "Docs");
    assert.ok("success" in shared);
    const text = render(compose(shared.success, joined));
    const strict = parse("abs", "file", text);
    const tolerant = parseLenient("abs", "file", text.replaceAll("\\", "/"));
    assert.ok("success" in strict);
    assert.ok("success" in tolerant);
    assert.equal(render(strict.success) === text, true);
    assert.equal(render(tolerant.success) === text, true);
  };
  assert.doesNotThrow(check);
});
