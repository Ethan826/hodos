import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { anchorOf, compose, endpointOf } from "../../src/domain/path.ts";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import * as url from "../../src/domain/url.ts";
import { parseLenient } from "../../src/format/url-lenient.ts";
import { parse } from "../../src/format/url-parse.ts";
import { render } from "../../src/format/url-render.ts";
import { name, names, partsOf, shortTexts } from "../domain/fixtures.ts";
import { attempt, returns } from "./returns.ts";

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];
const ends: ReadonlyArray<Endpoint<"url">> = [
  "trailingSlash",
  "noTrailingSlash",
];

/** Independent grammar over short separated pieces. */
const raw = /^[A-Za-z0-9_.!~*'()-]*$/u;
const alternate = /^[A-Za-z0-9_.!~*'()$&+,;=:@[\]^|-]*$/u;
const escape = /%[0-9A-Fa-f]{2}/gu;
const nameOutcome = (piece: string, position: number, lenient: boolean) => {
  const residue = piece.replace(escape, "");
  const decoded = attempt(() => decodeURIComponent(piece));
  const encoding = { _tag: "InvalidEncoding", position };
  if (!(lenient ? alternate : raw).test(residue) || "failure" in decoded) {
    return { failure: encoding };
  }
  const text = decoded.success;
  if (!lenient && encodeURIComponent(text) !== piece) {
    return { failure: encoding };
  }
  const failure = (reason: object) => ({
    failure: { _tag: "InvalidName", position, reason },
  });
  if (text === "") return failure({ _tag: "EmptySegment" });
  if (text === "." || text === "..") {
    return failure({ _tag: "DotSegment", text });
  }
  const index = forbiddenIndex(text);
  if (index !== -1) return failure({ _tag: "ForbiddenCharacter", index });
  return { text };
};

const forbiddenIndex = (text: string) => {
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    if (unit <= 31 || unit === 127 || unit === 47 || unit === 92) {
      return index;
    }
  }
  return -1;
};

const expected = (
  anchor: Anchor,
  endpoint: Endpoint<"url">,
  input: string,
  lenient: boolean,
) => {
  const text =
    lenient
    && input.startsWith("./")
    && input.length > 2
    && input.charAt(2) !== "/"
      ? input.slice(2)
      : input;
  if (text.startsWith("//")) return { failure: { _tag: "InvalidRoot" } };
  const absolute = text.startsWith("/");
  if (absolute !== (anchor === "abs")) {
    return { failure: { _tag: "WrongAnchor", expected: anchor } };
  }
  const closing = text.endsWith("/");
  if (closing !== (endpoint === "trailingSlash")) {
    return { failure: { _tag: "WrongEndpoint", expected: endpoint } };
  }
  if (lenient && input.split("/")[0]?.includes(":")) {
    return { failure: { _tag: "InvalidEncoding", position: 0 } };
  }
  const parts = text.split("/");
  if (absolute) parts.shift();
  if (closing) parts.pop();
  const texts: Array<string> = [];
  if (text !== "./") {
    for (const [position, piece] of parts.entries()) {
      const outcome = nameOutcome(piece, position, lenient);
      if ("failure" in outcome) return outcome;
      texts.push(outcome.text);
    }
  }
  return { target: "url", anchor, endpoint, texts };
};

await test("URL readers agree with a separate grammar and fault order", () => {
  const inputs = shortTexts(
    [
      "a",
      ".",
      "/",
      "%",
      "%41",
      "%2F",
      "%2e",
      "%C3%A9",
      "%c3%a9",
      "+",
      ":",
      "[",
      "|",
      "^",
      "é",
      "?",
      " ",
      "\ud800",
      "\n",
    ],
    3,
  );
  for (const text of inputs) {
    for (const anchor of anchors) {
      for (const end of ends) {
        for (const lenient of [false, true]) {
          const read = lenient ? parseLenient : parse;
          const outcome = returns(() => read(anchor, end, text));
          const actual =
            "success" in outcome
              ? returns(() => partsOf(outcome.success))
              : { failure: outcome.failure };
          assert.deepEqual(
            actual,
            expected(anchor, end, text, lenient),
            JSON.stringify({ anchor, end, text, lenient }),
          );
          if ("success" in outcome) {
            const canonical = returns(() => render(outcome.success));
            if (!lenient) assert.equal(canonical, text);
            const strict = returns(() => parse(anchor, end, canonical));
            const tolerant = returns(() =>
              parseLenient(anchor, end, canonical),
            );
            assert.ok("success" in strict && "success" in tolerant);
            assert.deepEqual(
              returns(() => partsOf(strict.success)),
              actual,
            );
            assert.deepEqual(
              returns(() => partsOf(tolerant.success)),
              actual,
            );
            assert.equal(
              returns(() => render(strict.success)),
              canonical,
            );
          }
        }
      }
    }
  }
});

/** Leaves out controls, U+007F, slash, backslash and surrogates. */
const scalar = fc.oneof(
  fc.integer({ min: 0x20, max: 0x2e }),
  fc.integer({ min: 0x30, max: 0x5b }),
  fc.integer({ min: 0x5d, max: 0x7e }),
  fc.integer({ min: 0x80, max: 0xd7ff }),
  fc.integer({ min: 0xe000, max: 0x10ffff }),
);
const scalarName = (codes: ReadonlyArray<number>) =>
  "a" + String.fromCodePoint(...codes);
const word = fc.array(scalar, { minLength: 1, maxLength: 12 }).map(scalarName);

await test("URL round trips and injectivity over Unicode names", async () => {
  const roundTrip = (
    prefix: ReadonlyArray<string>,
    first: string,
    second: string,
  ) => {
    const base = returns(() => url.directory(names(url, prefix)));
    const relative = returns(() => compose(base, url.file(name(url, first))));
    const other = returns(() => compose(base, url.file(name(url, second))));
    assert.equal(
      returns(() => render(relative) === render(other)),
      first === second,
    );
    for (const path of [
      base,
      relative,
      returns(() => compose(url.root, base)),
      returns(() => compose(url.root, relative)),
    ]) {
      const rendered = returns(() => render(path));
      const decoded = returns(() =>
        parse(anchorOf(path), endpointOf(path), rendered),
      );
      assert.ok("success" in decoded);
      assert.deepEqual(
        returns(() => partsOf(decoded.success)),
        returns(() => partsOf(path)),
      );
    }
  };
  await fc.assert(
    fc.property(fc.array(word, { maxLength: 5 }), word, word, roundTrip),
  );
});
