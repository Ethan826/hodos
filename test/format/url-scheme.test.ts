import assert from "node:assert/strict";
import { test } from "node:test";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import { parseLenient } from "../../src/format/url-lenient.ts";
import { parse } from "../../src/format/url-parse.ts";
import { render } from "../../src/format/url-render.ts";
import { textsOf } from "../domain/fixtures.ts";
import { returns } from "./returns.ts";

/** The fault of a text whose first name could be taken for a scheme. */
const refusedFirst = { _tag: "InvalidEncoding", position: 0 };

/**
 * A URL reader can take the text before a colon for a scheme (`http:`), so
 * RFC 3986 section 4.2 forbids a colon in the first name of a relative text.
 * The last rows also have a second fault, which must not be the one reported.
 */
const refused: ReadonlyArray<string> = [
  "http:/etc/passwd",
  "http://example.test/x",
  "https:evil.example",
  "javascript:alert(1)",
  "a:b",
  "a:",
  ":a",
  ":",
  "1:2",
  "a%41:b",
  "@scope:x/b",
  "a:b/c:d",
  "a:b/%",
  "a:b//c",
  "a:%2F",
  "a:%",
  "a:b/..",
];

await test("a colon in the first name of a relative text is refused", () => {
  for (const text of refused) {
    const read = () => parseLenient("rel", "noTrailingSlash", text);
    assert.deepEqual(
      returns(read),
      { _tag: "Failure", failure: refusedFirst },
      text,
    );
  }
  for (const text of ["a:/", "a:b/c/", "http://", "http:///"]) {
    const read = () => parseLenient("rel", "trailingSlash", text);
    assert.deepEqual(
      returns(read),
      { _tag: "Failure", failure: refusedFirst },
      text,
    );
  }
});

type Wrong = readonly [Anchor, Endpoint<"url">, string, object];

/** The start and the end are checked before any name, as for other names. */
const wrongShape: ReadonlyArray<Wrong> = [
  [
    "abs",
    "noTrailingSlash",
    "http://example.test/x",
    { _tag: "WrongAnchor", expected: "abs" },
  ],
  ["abs", "trailingSlash", "a:b", { _tag: "WrongAnchor", expected: "abs" }],
  [
    "rel",
    "noTrailingSlash",
    "a:b/",
    { _tag: "WrongEndpoint", expected: "noTrailingSlash" },
  ],
  [
    "rel",
    "trailingSlash",
    "a:b",
    { _tag: "WrongEndpoint", expected: "trailingSlash" },
  ],
];

await test("the wrong start or end is reported before the colon", () => {
  for (const [anchor, endpoint, text, failure] of wrongShape) {
    const read = () => parseLenient(anchor, endpoint, text);
    assert.deepEqual(returns(read), { _tag: "Failure", failure }, text);
  }
});

type Read = readonly [
  Anchor,
  Endpoint<"url">,
  string,
  ReadonlyArray<string>,
  string,
];

/** Texts in which no reader can take the colon for the end of a scheme. */
const allowed: ReadonlyArray<Read> = [
  ["rel", "noTrailingSlash", "./a:b", ["a:b"], "a%3Ab"],
  ["rel", "trailingSlash", "./a:b/", ["a:b"], "a%3Ab/"],
  ["rel", "noTrailingSlash", "./a:b/c:d", ["a:b", "c:d"], "a%3Ab/c%3Ad"],
  ["rel", "noTrailingSlash", "a%3Ab", ["a:b"], "a%3Ab"],
  ["rel", "noTrailingSlash", "a%3ab", ["a:b"], "a%3Ab"],
  ["rel", "noTrailingSlash", "a/b:c", ["a", "b:c"], "a/b%3Ac"],
  ["rel", "noTrailingSlash", "a/:", ["a", ":"], "a/%3A"],
  ["abs", "noTrailingSlash", "/a:b", ["a:b"], "/a%3Ab"],
  ["abs", "noTrailingSlash", "/http:/x", ["http:", "x"], "/http%3A/x"],
  [
    "abs",
    "noTrailingSlash",
    "/wiki/Talk:A",
    ["wiki", "Talk:A"],
    "/wiki/Talk%3AA",
  ],
];

await test("a colon anywhere else is read, and written escaped", () => {
  for (const [anchor, endpoint, text, names, written] of allowed) {
    const result = returns(() => parseLenient(anchor, endpoint, text));
    assert.ok("success" in result, text);
    assert.deepEqual(
      returns(() => textsOf(result.success)),
      names,
    );
    assert.equal(
      returns(() => render(result.success)),
      written,
    );
  }
});

await test("a text with ./ counts positions without that prefix", () => {
  const failures: ReadonlyArray<readonly [string, number]> = [
    ["./a:%", 0],
    ["./a:b/%", 1],
  ];
  for (const [text, position] of failures) {
    assert.deepEqual(
      returns(() => parseLenient("rel", "noTrailingSlash", text)),
      { _tag: "Failure", failure: { _tag: "InvalidEncoding", position } },
      text,
    );
  }
});

await test("the strict reader refuses each of the literals [ ] | ^ :", () => {
  for (const character of ["[", "]", "|", "^", ":"]) {
    const paths: ReadonlyArray<readonly [Anchor, string]> = [
      ["rel", `a/b${character}`],
      ["abs", `/a/b${character}`],
    ];
    for (const [anchor, text] of paths) {
      const result = returns(() =>
        parseLenient(anchor, "noTrailingSlash", text),
      );
      assert.ok("success" in result, text);
      assert.deepEqual(
        returns(() => textsOf(result.success)),
        ["a", `b${character}`],
      );
      assert.equal(
        returns(() => render(result.success)),
        text.replace(character, encodeURIComponent),
      );
      assert.deepEqual(
        returns(() => parse(anchor, "noTrailingSlash", text)),
        { _tag: "Failure", failure: { _tag: "InvalidEncoding", position: 1 } },
      );
    }
  }
});
