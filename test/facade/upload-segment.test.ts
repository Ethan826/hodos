import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors, Target } from "../../src/facade/index.ts";
import { posix, textOf, url, win32 } from "../../src/facade/index.ts";
import { assertPair } from "./pair-readings.ts";
import { uploadExamples } from "./upload-segment-examples.ts";

const register = async <T extends Target>(
  target: T,
  library: Constructors<T>,
) => {
  for (const [index, [label, text, fault]] of uploadExamples.entries()) {
    const title = target + " upload name " + String(index + 1) + ": " + label;
    await test(title, () => {
      const checked = library.safeUploadSegment(text);
      assert.deepEqual(checked.success ? undefined : checked.error, fault);
      const throwing = () => library.uploadSegment(text);
      assertPair(checked, throwing);
      if (fault !== undefined) {
        assert.throws(throwing, {
          message: "Hodos refused the input: " + fault.code,
        });
      }
      if (checked.success) {
        assert.equal(textOf(checked.data), text);
        assert.equal(textOf(posix.segment(text)), text);
        assert.equal(textOf(win32.segment(text)), text);
        assert.equal(textOf(url.segment(text)), text);
      }
    });
  }

  await test(target + " ordinary name reader admits .htaccess", () => {
    const name = ".htaccess";
    assert.equal(textOf(library.segment(name)), name);
  });
};

await register("posix", posix);
await register("win32", win32);
await register("url", url);

await test("ordinary path readers admit .htaccess", () => {
  const name = ".htaccess";
  assert.equal(posix.render(posix.parse("rel", "file", name)), name);
  assert.equal(win32.render(win32.parse("rel", "file", name)), name);
  assert.equal(url.render(url.parse("rel", "noTrailingSlash", name)), name);
});

/** Decodes ASCII escapes only, repeating while the text changes. */
const decodeAscii = (text: string): string => {
  const decode = (escape: string, digits: string) => {
    const value = Number.parseInt(digits, 16);
    return value <= 0x7f ? String.fromCharCode(value) : escape;
  };
  let current = text;
  for (;;) {
    const next = current.replace(/%([0-9a-f]{2})/gi, decode);
    if (next === current) return next;
    current = next;
  }
};

const alphabet = ["0", "2", "3", "5", "6", "%", "c", "e", "f"];
const appendLetter = (prefix: string) => {
  const append = (letter: string) => prefix + letter;
  return alphabet.map(append);
};

await test("repeated ASCII decoding of accepted names adds no unsafe text", () => {
  const unsafe = /[./:\\]|(?=\p{ASCII})\p{Cc}/u;
  let names = ["a"];
  for (let length = 0; length <= 5; length += 1) {
    for (const name of names) {
      if (posix.safeUploadSegment(name).success) {
        assert.doesNotMatch(decodeAscii(name), unsafe);
      }
    }
    names = names.flatMap(appendLetter);
  }
});

const forms: ReadonlyArray<"NFC" | "NFD" | "NFKC" | "NFKD"> = [
  "NFC",
  "NFD",
  "NFKC",
  "NFKD",
];

await test("normalizing admitted Unicode characters produces no path syntax", () => {
  const unsafe = /[/\\]|^\.[ .]*$/u;
  for (let point = 0; point <= 0x10ffff; point += 1) {
    const character = String.fromCodePoint(point);
    for (const after of ["", "\u00a0", "a"]) {
      const name = character + after;
      if (posix.safeUploadSegment(name).success) {
        for (const form of forms) {
          assert.doesNotMatch(
            name.normalize(form),
            unsafe,
            "U+" + point.toString(16) + " under " + form,
          );
        }
      }
    }
  }
});
