import assert from "node:assert/strict";
import { test } from "node:test";
import * as url from "../../src/domain/url.ts";
import { parseLenient } from "../../src/format/url-lenient.ts";
import { parse } from "../../src/format/url-parse.ts";
import { textsOf } from "../domain/fixtures.ts";
import { attempt, returns } from "./returns.ts";

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/** Every byte is written as one uppercase escape. */
const spelling = (bytes: ReadonlyArray<number>) => {
  const escape = (byte: number) =>
    "%" + byte.toString(16).toUpperCase().padStart(2, "0");
  return bytes.map(escape).join("");
};

const checkSpelling = (bytes: ReadonlyArray<number>, text: string) => {
  const strict = () => returns(() => parse("rel", "noTrailingSlash", text));
  const tolerant = () =>
    returns(() => parseLenient("rel", "noTrailingSlash", text));
  const decode = () => decoder.decode(Uint8Array.from(bytes));
  const decoding = attempt(decode);
  if ("failure" in decoding) {
    assert.throws(decode, TypeError);
    const failure = {
      _tag: "Failure",
      failure: { _tag: "InvalidEncoding", position: 0 },
    };
    assert.deepEqual(strict(), failure, text);
    assert.deepEqual(tolerant(), failure, text);
    return;
  }
  const decoded = decoding.success;
  const name = returns(() => url.segment(decoded));
  const lenient = tolerant();
  if ("failure" in name) {
    assert.deepEqual(
      lenient,
      {
        _tag: "Failure",
        failure: {
          _tag: "InvalidName",
          position: 0,
          reason: name.failure,
        },
      },
      text,
    );
  } else {
    assert.ok("success" in lenient, text);
    assert.deepEqual(
      returns(() => textsOf(lenient.success)),
      [decoded],
    );
  }
  if (encodeURIComponent(decoded) === text) {
    assert.deepEqual(strict(), lenient, text);
  } else {
    assert.deepEqual(
      strict(),
      {
        _tag: "Failure",
        failure: {
          _tag: "InvalidEncoding",
          position: 0,
        },
      },
      text,
    );
  }
};

/** Varies the case of successive hexadecimal letters within the escapes. */
const mixedCase = (text: string) => {
  let letters = 0;
  const alternateCase = (letter: string) => {
    letters += 1;
    return letters % 2 === 0 ? letter : letter.toLowerCase();
  };
  return text.replace(/[A-F]/gu, alternateCase);
};

const check = (bytes: ReadonlyArray<number>) => {
  const text = spelling(bytes);
  for (const variant of new Set([text, text.toLowerCase(), mixedCase(text)])) {
    checkSpelling(bytes, variant);
  }
};

await test("UTF-8 readers agree with fatal TextDecoder at byte boundaries", () => {
  for (let byte = 0; byte <= 255; byte += 1) {
    check([byte]);
    check([byte, 0x80]);
    check([byte, 0x80, 0x80]);
    check([byte, 0x90, 0x80, 0x80]);
  }
  const edges = [0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc0];
  for (const first of [
    0xc1, 0xc2, 0xdf, 0xe0, 0xe1, 0xec, 0xed, 0xee, 0xef, 0xf0, 0xf1, 0xf3,
    0xf4, 0xf5,
  ]) {
    for (const edge of edges) {
      check([first, edge]);
      check([first, edge, 0x80]);
      check([first, edge, 0x80, 0x80]);
      for (const second of [0x80, 0x90, 0xa0]) {
        check([first, second, edge]);
        check([first, second, edge, 0x80]);
        check([first, second, 0x80, edge]);
      }
    }
  }
  check([0xef, 0xbb, 0xbf]);
  check([0xf4, 0x8f, 0xbf, 0xbf]);
});

await test("UTF-8 cannot be interrupted by raw letters or new first bytes", () => {
  for (const text of [
    "%",
    "%G1",
    "%C2a",
    "%E0%A0a",
    "%F0%90%80a",
    "%C2%C2%A0",
    "%E0%A0%C2%A0",
    "%F0%90%80%C2%A0",
  ]) {
    for (const read of [parse, parseLenient]) {
      assert.deepEqual(
        returns(() => read("rel", "noTrailingSlash", text)),
        {
          _tag: "Failure",
          failure: {
            _tag: "InvalidEncoding",
            position: 0,
          },
        },
        text,
      );
    }
  }
});
