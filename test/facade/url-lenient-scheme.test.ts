import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import { url } from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";

// RFC 3986 section 4.2: the first name of a relative reference must not
// hold a colon, because a reader takes the text before it for a scheme.
// `parseLenient` refuses such a text and still reads `./a:b`, which is how
// RFC 3986 says to write it.

/** Where a browser resolves the relative texts below. */
const base = "http://h.test/base/dir/";

/** Relative texts whose first name has a colon after a scheme-like word. */
const schemeTexts = [
  "http:/etc/passwd",
  "http:../x",
  "http:%2e%2e/x",
  "https:evil.example/x",
  "javascript:alert(1)",
  "a:b",
];

/** What `parseLenient` made of a relative text, as the text it writes. */
const accepted = (text: string): ReadonlyArray<string> => {
  const result = url.safeParseLenient("rel", "noTrailingSlash", text);
  return result.success ? [url.render(result.data)] : [];
};

for (const text of schemeTexts) {
  await test(`parseLenient agrees with URL on ${text}, or refuses it`, () => {
    const viaHodos = accepted(text).map(written => new URL(written, base).href);
    const viaBrowser = viaHodos.map(() => new URL(text, base).href);
    assert.deepEqual(viaHodos, viaBrowser);
  });
}

/** Whether each entry of the package reads a relative text. */
const readBy = (text: string) => {
  const file = "noTrailingSlash";
  const { parseLenient } = forFpTs.url;
  return [
    url.safeParseLenient("rel", file, text).success,
    "success" in forEffect.url.parseLenient("rel", file, text),
    forNeverthrow.url.parseLenient("rel", file, text).isOk(),
    "right" in pipe(text, parseLenient("rel", file)),
  ];
};

await test("every entry refuses a:b and reads ./a:b and [id]|a", () => {
  assert.deepEqual(readBy("a:b"), [false, false, false, false]);
  assert.deepEqual(readBy("./a:b"), [true, true, true, true]);
  assert.deepEqual(readBy("[id]|a"), [true, true, true, true]);
});
