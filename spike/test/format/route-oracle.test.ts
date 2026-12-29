import assert from "node:assert/strict";
import { test } from "node:test";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import type { AnyRoute } from "../../src/domain/route.ts";
import { integer, text } from "../../src/format/conversions.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { closedRouteOf, routeOf, successOf } from "./route-fixtures.ts";

// Every text up to a length, from a few tokens. What is right is decided here
// by regular expressions, `URL` and `URLSearchParams`, and never by Hodos.

/** Every text of at most `length` of the tokens, after a beginning. */
const textsOf = (
  start: string,
  tokens: ReadonlyArray<string>,
  length: number,
): ReadonlyArray<string> => {
  const all = [start];
  let longest = [start];
  for (let count = 0; count < length; count += 1) {
    longest = longest.flatMap(begun => tokens.map(token => begun + token));
    all.push(...longest);
  }
  return all;
};

/** What a reader gives, or nothing if it refuses. */
const answerOf = (read: typeof parseRoute, route: AnyRoute, url: string) => {
  const result = read(route, url);
  return "success" in result ? result.success : undefined;
};

/** Checks both readers against the values that a URL should have. */
const checkBoth = (
  route: AnyRoute,
  url: string,
  lenient: { readonly unknown: ReadonlyArray<unknown> } | undefined,
  isExact: boolean,
) => {
  assert.deepEqual(answerOf(parseRouteLenient, route, url), lenient, url);
  const exact = answerOf(parseRoute, route, url);
  assert.equal(exact !== undefined, isExact, url);
  if (lenient === undefined) return;
  const { unknown, ...values } = lenient;
  if (isExact) {
    assert.deepEqual(exact, values);
    assert.deepEqual(unknown, []);
  }
  const written = successOf(renderRoute(route, values));
  assert.deepEqual(successOf(parseRoute(route, written)), values, url);
  if (isExact) assert.equal(written, url);
};

/** A percent sign that begins none of the good escapes among the tokens. */
const brokenEscape = /%(?!61|2B|3B|C3%A9|A9)/u;

/** The values of a list, where one empty text means an empty list. */
const listOf = (items: ReadonlyArray<string>) =>
  items.join("") === "" ? [] : items;

await test("queries are read as URLSearchParams reads them", () => {
  const route = routeOf(["u"], { a: text, b: optional(list(text)) });
  const unit = "(?:[ab]|%(?:2B|3B|20|26|3D|25|3F|C3%A9))";
  const written = new RegExp(`^/u\\?a=${unit}*(?:&b=|(?:&b=${unit}+)*)$`, "u");
  const tokens = ["a", "b", "=", "&", "+", "%61", "%2B", "%3B", "%", "#", ";"];
  const urls = textsOf("/u?", [...tokens, "?", "é", "%C3%A9", "\t"], 4);
  assert.equal(urls.length, 54_241);
  for (const url of urls) {
    const query = url.slice("/u?".length);
    const params = new URLSearchParams("?" + query);
    const [a, ...others] = params.getAll("a");
    const b = params.getAll("b");
    const isRead =
      !brokenEscape.test(query)
      && !/[#\t]/u.test(url)
      && a !== undefined
      && others.length === 0
      && !(b.length > 1 && b.includes(""));
    const unknown = [...params].filter(
      ([name]) => name !== "a" && name !== "b",
    );
    const values = b.length === 0 ? { a } : { a, b: listOf(b) };
    const lenient = { path: {}, query: values, unknown };
    checkBoth(route, url, isRead ? lenient : undefined, written.test(url));
  }
});

/** The integer that a text writes, by a rule of its own. */
const integerOf = (written: string) =>
  /^(?:0|-?[1-9][0-9]*)$/u.test(written) ? Number(written) : undefined;

await test("an optional integer is read as URLSearchParams reads it", () => {
  const route = routeOf(["u"], { n: optional(integer) });
  const tokens = ["n", "=", "&", "-", "0", "1", "+", "%31"];
  const urls = textsOf("/u?", tokens, 5);
  assert.equal(urls.length, 37_449);
  for (const url of urls) {
    const params = new URLSearchParams(url.slice("/u".length));
    const texts = params.getAll("n");
    const numbers = texts.map(integerOf);
    const isRead = texts.length < 2 && !numbers.includes(undefined);
    const query = Object.fromEntries(numbers.map(n => ["n", n]));
    const unknown = [...params].filter(([name]) => name !== "n");
    const isExact = isRead && /^\/u\?n=[-0-9]+$/u.test(url);
    const lenient = { path: {}, query, unknown };
    checkBoth(route, url, isRead ? lenient : undefined, isExact);
  }
});

await test("paths are read by the rules for names", () => {
  const tokens = ["/", "u", "U", "a", "1", "042", "-3", "..", ".", "%2e"];
  const escapes = ["%61", "%2F", "%C3%A9", "%c3%a9", "é", "@", "%40"];
  const urls = ["/", "/u/"].flatMap(start =>
    textsOf(start, [...tokens, ...escapes], 3),
  );
  assert.equal(urls.length, 10_440);
  const shapes = [
    [routeOf, /^\/([^/]+)\/([^/]+)$/u, ""],
    [closedRouteOf, /^\/([^/]+)\/([^/]+)\/$/u, "/"],
  ] as const;
  const kinds = [
    [text, (name: string) => name],
    [integer, integerOf],
  ] as const;
  for (const [make, shape, end] of shapes) {
    for (const [as, valueOf] of kinds) {
      const route = make(["u", { name: "p", as }]);
      for (const url of urls) {
        const [, first = "", second = ""] = shape.exec(url) ?? [];
        const name = decodeURIComponent(second);
        const isName = !["", ".", ".."].includes(name) && !name.includes("/");
        const isRead =
          decodeURIComponent(first) === "u" && isName && !url.includes("é");
        const p = isRead ? valueOf(name) : undefined;
        const lenient = { path: { p }, query: {}, unknown: [] };
        const exact = "/u/" + encodeURIComponent(name) + end;
        checkBoth(
          route,
          url,
          p === undefined ? undefined : lenient,
          p !== undefined && url === exact,
        );
      }
    }
  }
});
