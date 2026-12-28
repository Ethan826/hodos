import assert from "node:assert/strict";
import { test } from "node:test";
import {
  integer,
  list,
  optional,
  param,
  route,
  safeParse,
  safeParseLenient,
  safeRender,
  text,
} from "../../src/facade/routes/index.ts";
import type { Aim, Answer, RouteAttack } from "./route-attacks.ts";
import { routeAttacks } from "./route-attacks.ts";

const admin = route(["admin"]);
const page = route(["p", param("id", text)]);
const search = route(["s"], {
  q: optional(text),
  tag: optional(list(text)),
  n: optional(integer),
});

const readings = (aim: Aim, url: string) => {
  switch (aim) {
    case "page":
      return [safeParse(page, url), safeParseLenient(page, url)];
    case "admin":
      return [safeParse(admin, url), safeParseLenient(admin, url)];
    case "search":
      return [safeParse(search, url), safeParseLenient(search, url)];
  }
};

/** The whole result that a short answer of the table stands for. */
const resultOf = (answer: Answer, rest: object) =>
  "refused" in answer
    ? { success: false, error: answer.refused }
    : { success: true, data: { path: {}, query: {}, ...rest, ...answer } };

const check = ({ aim, url, strict, lenient }: RouteAttack) => {
  assert.deepEqual(readings(aim, url), [
    resultOf(strict, {}),
    resultOf(lenient, { unknown: [] }),
  ]);
};

for (const [family, { attacks }] of Object.entries(routeAttacks)) {
  for (const attack of attacks) {
    await test(`${family}: ${attack.attack}`, () => {
      check(attack);
    });
  }
}

await test("the table has 9 families, 18 advisories and 45 attacks", () => {
  const families = Object.values(routeAttacks);
  const cited = new Set(families.flatMap(({ advisories }) => advisories));
  assert.equal(families.length, 9);
  assert.equal(cited.size, 18);
  assert.equal(families.flatMap(({ attacks }) => attacks).length, 45);
});

/** Values that a visitor could choose to send someone to another server. */
const hosts = ["/evil.example", "\\evil.example", "//e", "", ".", "..", "\t"];

await test("no value of a path makes a URL of another server", () => {
  const first = route([param("name", text)]);
  for (const name of hosts)
    assert.equal(safeRender(first, { path: { name } }).success, false, name);
  const written = safeRender(first, { path: { name: "@evil.example:80" } });
  assert.ok(written.success);
  const { host, pathname } = new URL(written.data, "https://good.example");
  assert.equal(host, "good.example");
  assert.equal(pathname, "/%40evil.example%3A80");
});

await test("no value of a query leaves its parameter", () => {
  for (const q of [
    "a&n=1",
    "a#b",
    "a;n=1",
    "a=b",
    "a\r\nX: y",
    "?",
    "+",
    "%26",
  ]) {
    const written = safeRender(search, { query: { q } });
    assert.ok(written.success);
    const url = new URL(written.data, "https://good.example");
    assert.deepEqual([...url.searchParams], [["q", q]]);
    assert.equal(url.hash, "");
    assert.match(written.data, /^\/s\?q=[A-Za-z0-9._~%-]*$/);
  }
});
