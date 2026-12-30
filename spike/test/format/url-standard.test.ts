import assert from "node:assert/strict";
import { test } from "node:test";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import { parseLenient } from "../../src/format/url-lenient.ts";
import { parse } from "../../src/format/url-parse.ts";
import { render } from "../../src/format/url-render.ts";
import { shortTexts, textsOf } from "../domain/fixtures.ts";
import { returns } from "./returns.ts";

const origins = ["http://h.test", "https://h.test"];
const folder = "/base/dir/";
const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];

/** The end that a text states, so that the reader can only refuse its names. */
const endOf = (text: string): Endpoint<"url"> =>
  text.endsWith("/") ? "trailingSlash" : "noTrailingSlash";

/** Where a browser goes from a page in the folder. */
const target = (origin: string, text: string) =>
  new URL(text, origin + folder).href;

/** The address with these names, each escaped, made without Hodos. */
const address = (
  origin: string,
  anchor: Anchor,
  names: ReadonlyArray<string>,
  end: Endpoint<"url">,
) => {
  const start = anchor === "abs" ? "/" : folder;
  const closing = end === "trailingSlash" && names.length > 0 ? "/" : "";
  return origin + start + names.map(encodeURIComponent).join("/") + closing;
};

/** Escapes what `encodeURIComponent` does, so two spellings compare equal. */
const escaped = (origin: string, href: string) => {
  const respell = (piece: string) =>
    encodeURIComponent(decodeURIComponent(piece));
  return origin + href.slice(origin.length).split("/").map(respell).join("/");
};

/**
 * Has every character that ends a scheme, separates names or starts a query,
 * the literals that only the lenient reader takes, and white space, which
 * `URL` drops from the ends and, for a tab, from anywhere.
 */
const alphabet = [
  "a",
  ":",
  "/",
  "\\",
  ".",
  "?",
  "#",
  "%",
  "[",
  "]",
  "|",
  "^",
  "\t",
  " ",
  "%3A",
  "%2e",
];

await test("what the lenient reader accepts leads where URL leads", () => {
  let accepted = 0;
  for (const text of shortTexts(alphabet, 4)) {
    for (const anchor of anchors) {
      const end = endOf(text);
      const result = returns(() => parseLenient(anchor, end, text));
      if ("success" in result) {
        accepted += 1;
        const message = JSON.stringify(text);
        const names = returns(() => textsOf(result.success));
        const written = returns(() => render(result.success));
        for (const origin of origins) {
          const expected = address(origin, anchor, names, end);
          const href = target(origin, text);
          assert.equal(escaped(origin, href), expected, message);
          assert.equal(target(origin, written), expected, message);
        }
        assert.deepEqual(
          returns(() => parse(anchor, end, written)),
          result,
          message,
        );
      }
    }
  }
  assert.ok(
    accepted > 4_000,
    `the sweep accepted only ${String(accepted)} texts`,
  );
});

/** Every character that can stand unescaped in a name, for each reader. */
const strictLiterals =
  "!'()*-.0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~";
const lenientLiterals =
  "!$&'()*+,-.0123456789:;=@ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  + "[]^_abcdefghijklmnopqrstuvwxyz|~";

await test("each reader takes exactly its own literal characters", () => {
  const everyUnit = Array.from({ length: 0x1_00_00 }, (_, unit) =>
    String.fromCharCode(unit),
  );
  const readers: ReadonlyArray<readonly [typeof parse, string]> = [
    [parse, strictLiterals],
    [parseLenient, lenientLiterals],
  ];
  for (const [read, literals] of readers) {
    const isLiteral = (character: string) => {
      const text = `/a${character}b`;
      const result = returns(() => read("abs", "noTrailingSlash", text));
      return "success" in result && textsOf(result.success).length === 1;
    };
    assert.equal(everyUnit.filter(isLiteral).join(""), literals);
  }
});
