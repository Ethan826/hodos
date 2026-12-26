import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyPath } from "../../src/domain/path.ts";
import { anchorOf, compose, endpointOf } from "../../src/domain/path.ts";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import * as url from "../../src/domain/url.ts";
import { parseLenient } from "../../src/format/url-lenient.ts";
import { parse } from "../../src/format/url-parse.ts";
import { render } from "../../src/format/url-render.ts";
import { name, names, partsOf } from "../domain/fixtures.ts";
import { returns } from "./returns.ts";

const directory = (texts: ReadonlyArray<string>) =>
  returns(() => url.directory(names(url, texts)));
const file = (text: string) => returns(() => url.file(name(url, text)));
const examples: ReadonlyArray<readonly [AnyPath<"url">, string]> = [
  [url.empty, "./"],
  [url.root, "/"],
  [directory(["a", "b"]), "a/b/"],
  [returns(() => compose(url.root, directory(["a", "b"]))), "/a/b/"],
  [returns(() => compose(directory(["a"]), file("b"))), "a/b"],
  [returns(() => compose(url.root, file("A?B#C"))), "/A%3FB%23C"],
  [file("x:y"), "x%3Ay"],
  [file("100% done"), "100%25%20done"],
  [file("%2F"), "%252F"],
  [file("\u{1F600}"), "%F0%9F%98%80"],
  [file("é"), "%C3%A9"],
  [file("e\u0301"), "e%CC%81"],
];

await test("URL rendering uses the hand-written canonical spellings", () => {
  for (const [path, text] of examples) {
    assert.equal(
      returns(() => render(path)),
      text,
    );
  }
});

await test("URL strict and lenient reading invert canonical rendering", () => {
  for (const [path, text] of examples) {
    for (const read of [parse, parseLenient]) {
      const result = returns(() =>
        read(anchorOf(path), endpointOf(path), text),
      );
      assert.ok("success" in result);
      assert.deepEqual(
        returns(() => partsOf(result.success)),
        returns(() => partsOf(path)),
      );
      assert.equal(
        returns(() => render(result.success)),
        text,
      );
    }
  }
});

await test("distinct URL path examples render distinctly", () => {
  const inspect = ([path]: (typeof examples)[number]) =>
    JSON.stringify(returns(() => partsOf(path)));
  assert.equal(new Set(examples.map(inspect)).size, examples.length);
  const renderExample = ([path]: (typeof examples)[number]) =>
    returns(() => render(path));
  const rendered = examples.map(renderExample);
  assert.equal(new Set(rendered).size, examples.length);
});

const badEncoding = (position: number) => ({
  _tag: "InvalidEncoding",
  position,
});
const badName = (position: number, reason: object) => ({
  _tag: "InvalidName",
  position,
  reason,
});
const dot = (position: number, text: string) =>
  badName(position, { _tag: "DotSegment", text });
const forbidden = (position: number, index: number) =>
  badName(position, { _tag: "ForbiddenCharacter", index });

type Refusal = readonly [Anchor, Endpoint<"url">, string, object];
const refusals: ReadonlyArray<Refusal> = [
  ["rel", "noTrailingSlash", "//x/%/", { _tag: "InvalidRoot" }],
  [
    "rel",
    "noTrailingSlash",
    "/x/%/",
    {
      _tag: "WrongAnchor",
      expected: "rel",
    },
  ],
  [
    "abs",
    "noTrailingSlash",
    "/x/%/",
    {
      _tag: "WrongEndpoint",
      expected: "noTrailingSlash",
    },
  ],
  ["rel", "noTrailingSlash", "", badName(0, { _tag: "EmptySegment" })],
  ["rel", "noTrailingSlash", "a//%", badName(1, { _tag: "EmptySegment" })],
  ["rel", "noTrailingSlash", "a/%/.", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/%2F", forbidden(1, 0)],
  ["rel", "noTrailingSlash", "a/%5C", forbidden(1, 0)],
  ["rel", "noTrailingSlash", "a/%00", forbidden(1, 0)],
  ["rel", "noTrailingSlash", "a/%1F", forbidden(1, 0)],
  ["rel", "noTrailingSlash", "a/%7F", forbidden(1, 0)],
  ["rel", "noTrailingSlash", "a/%C3%A9%2F", forbidden(1, 1)],
  ["rel", "noTrailingSlash", "a/%F0%9F%98%80%2F", forbidden(1, 2)],
  ["rel", "noTrailingSlash", "a/é", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/ ", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/?", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/#", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/\ud800", badEncoding(1)],
  ["rel", "noTrailingSlash", "a/%2F%", badEncoding(1)],
];

await test("URL readers return exact faults in precedence order", () => {
  for (const [anchor, end, text, failure] of refusals) {
    for (const read of [parse, parseLenient]) {
      assert.deepEqual(
        returns(() => read(anchor, end, text)),
        { _tag: "Failure", failure },
        JSON.stringify(text),
      );
    }
  }
});

await test("lenient URL spellings canonicalize once", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["%41", "A"],
    ["%c3%a9", "%C3%A9"],
    ["./$&+,;=:@", "%24%26%2B%2C%3B%3D%3A%40"],
    ["[id]|a", "%5Bid%5D%7Ca"],
    ["./a", "a"],
    ["%252F", "%252F"],
  ];
  for (const [text, canonical] of cases) {
    const result = returns(() => parseLenient("rel", "noTrailingSlash", text));
    assert.ok("success" in result, text);
    assert.equal(
      returns(() => render(result.success)),
      canonical,
    );
    const strict = returns(() => parse("rel", "noTrailingSlash", canonical));
    assert.ok("success" in strict);
    assert.deepEqual(
      returns(() => partsOf(strict.success)),
      returns(() => partsOf(result.success)),
    );
    if (text !== canonical) {
      assert.ok(
        "failure" in returns(() => parse("rel", "noTrailingSlash", text)),
      );
    }
  }
});

await test("lenient URL reading drops only one eligible dot prefix", () => {
  const read = parseLenient;
  for (const text of ["./", "././"]) {
    assert.deepEqual(
      returns(() => read("rel", "trailingSlash", text)),
      { _tag: "Success", success: url.empty },
    );
    assert.deepEqual(
      returns(() => read("rel", "noTrailingSlash", text)),
      {
        _tag: "Failure",
        failure: {
          _tag: "WrongEndpoint",
          expected: "noTrailingSlash",
        },
      },
    );
  }
  for (const text of ["././a", ".//a"]) {
    assert.deepEqual(
      returns(() => read("rel", "noTrailingSlash", text)),
      {
        _tag: "Failure",
        failure: dot(0, "."),
      },
    );
    assert.deepEqual(
      returns(() => read("rel", "trailingSlash", text)),
      {
        _tag: "Failure",
        failure: {
          _tag: "WrongEndpoint",
          expected: "trailingSlash",
        },
      },
    );
  }
  assert.deepEqual(
    returns(() => read("rel", "noTrailingSlash", "./a/%")),
    {
      _tag: "Failure",
      failure: badEncoding(1),
    },
  );
  assert.deepEqual(
    returns(() => read("rel", "noTrailingSlash", "./a/%2F")),
    {
      _tag: "Failure",
      failure: forbidden(1, 0),
    },
  );
});

await test("strict spelling is checked before decoded name admission", () => {
  assert.deepEqual(
    returns(() => parse("rel", "noTrailingSlash", "%2e%2e")),
    {
      _tag: "Failure",
      failure: badEncoding(0),
    },
  );
  assert.deepEqual(
    returns(() => parseLenient("rel", "noTrailingSlash", "%2E%2E")),
    {
      _tag: "Failure",
      failure: dot(0, ".."),
    },
  );
});

await test("URL rendering of append concatenates the rendered words", () => {
  for (const base of [url.empty, url.root, directory(["é", "x:y"])]) {
    for (const child of [url.empty, directory(["%2F"]), file("a+b")]) {
      const word = (path: AnyPath<"url">) =>
        returns(() => (render(path) === "./" ? "" : render(path)));
      const joined = word(base) + word(child);
      assert.equal(
        returns(() => render(compose(base, child))),
        joined || "./",
      );
    }
  }
});

await test("standard URL keeps origin, names and endpoint", () => {
  const base = "https://example.test/base/";
  for (const [path, text] of examples) {
    const absolute = returns(() => anchorOf(path)) === "abs";
    const rendered = returns(() => render(path));
    const result = absolute ? new URL(base) : new URL(rendered, base);
    if (absolute) result.pathname = rendered;
    assert.equal(result.origin, "https://example.test");
    assert.equal(
      result.pathname,
      absolute ? text : "/base/" + (text === "./" ? "" : text),
    );
    const parsed = returns(() =>
      parseLenient("abs", endpointOf(path), result.pathname),
    );
    assert.ok("success" in parsed);
    assert.deepEqual(
      returns(() => partsOf(parsed.success).texts),
      [...(absolute ? [] : ["base"]), ...returns(() => partsOf(path).texts)],
    );
    assert.equal(
      returns(() => endpointOf(parsed.success)),
      returns(() => endpointOf(path)),
    );
  }
});

await test("lenient absolute texts give the same decoded names as URL", () => {
  for (const text of ["/$&+,;=:@/%41/%c3%a9", "/%252F/", "/%EF%BB%BF"]) {
    const address = new URL(text, "https://example.test/base/");
    const endpoint = text.endsWith("/") ? "trailingSlash" : "noTrailingSlash";
    const parsed = returns(() => parseLenient("abs", endpoint, text));
    assert.ok("success" in parsed);
    assert.equal(address.origin, "https://example.test");
    const pieces = address.pathname.slice(1).split("/");
    if (endpoint === "trailingSlash") pieces.pop();
    const decode = (piece: string) => decodeURIComponent(piece);
    assert.deepEqual(
      returns(() => partsOf(parsed.success).texts),
      pieces.map(decode),
    );
    assert.equal(
      returns(() => endpointOf(parsed.success)),
      endpoint,
    );
  }
});
