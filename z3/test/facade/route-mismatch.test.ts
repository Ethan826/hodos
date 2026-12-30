import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import {
  conversion,
  integer,
  param,
  parse,
  parseLenient,
  parts,
  route,
  safeParse,
  safeParseLenient,
  safeRender,
  safeRoute,
  text,
  withTrailingSlash,
} from "../../src/facade/routes/index.ts";

const edit = route(["users", param("id", integer), "edit"]);

const noMatch = (rest: object) => ({
  success: false,
  error: { code: "NoMatch", ...rest },
});
const slash = noMatch({ problem: "trailingSlash" });

const rows: ReadonlyArray<readonly [url: string, answer: object]> = [
  ["/user/7/edit", noMatch({ problem: "otherName", position: 0 })],
  ["/users/7/view", noMatch({ problem: "otherName", position: 2 })],
  ["/users/7/Edit", noMatch({ problem: "otherName", position: 2 })],
  ["/users/7", noMatch({ problem: "tooShort", position: 2 })],
  ["/", noMatch({ problem: "tooShort", position: 0 })],
  ["/users/7/edit/x", noMatch({ problem: "tooLong", position: 3 })],
  ["/users/7/edit/x/y/", noMatch({ problem: "tooLong", position: 3 })],
  ["/users/7/edit/", slash],
  // The first name that differs wins over the length, and that over the slash.
  ["/user", noMatch({ problem: "otherName", position: 0 })],
  ["/user/7/view/x/", noMatch({ problem: "otherName", position: 0 })],
  ["/users/7/", noMatch({ problem: "tooShort", position: 2 })],
  // No conversion runs before the names match.
  ["/users/x/view", noMatch({ problem: "otherName", position: 2 })],
  ["/users/x/edit/", slash],
];

await test("a URL of another route says where it stopped matching", () => {
  for (const [url, answer] of rows)
    for (const read of [safeParse, safeParseLenient])
      assert.deepEqual(read(edit, url), answer, url);
  assert.deepEqual(safeParse(edit, "/users/x/edit"), {
    success: false,
    error: { code: "InvalidPathValue", name: "id", expected: "a whole number" },
  });
  assert.deepEqual(safeParse(withTrailingSlash(edit), "/users/7/edit"), slash);
});

await test("the slash of the root says nothing", () => {
  for (const root of [route([]), withTrailingSlash(route([]))]) {
    assert.deepEqual(parse(root, "/").path, {});
    assert.deepEqual(
      safeParse(root, "/a/"),
      noMatch({ problem: "tooLong", position: 0 }),
    );
  }
});

const names = fc.constantFrom("a", "b", "c");
const paths = fc.array(fc.option(names));
const urls = fc.record({
  path: paths,
  found: fc.array(names),
  isClosed: fc.boolean(),
  hasSlash: fc.boolean(),
});

/** Half of the names come from the route, so that many URLs nearly match. */
const cases = fc
  .tuple(urls, fc.array(fc.boolean(), { minLength: 10, maxLength: 10 }))
  .map(([{ path, found, ...ends }, copied]) => ({
    ...ends,
    path,
    found: found.map((name, index) =>
      copied[index] === true ? (path[index] ?? name) : name,
    ),
  }));

type Case = typeof cases extends fc.Arbitrary<infer Value> ? Value : never;

/** A route with a parameter for each `null`. */
const routeOf = (path: ReadonlyArray<string | null>, isClosed: boolean) => {
  const pieces = path.map(
    (name, index) => name ?? param("p" + String(index), text),
  );
  const result = safeRoute(pieces);
  assert.ok(result.success);
  return isClosed ? withTrailingSlash(result.data) : result.data;
};

const urlOf = (found: ReadonlyArray<string>, hasSlash: boolean) =>
  "/" + found.join("/") + (hasSlash && found.length > 0 ? "/" : "");

await test("the position is that of parts, for every problem", async () => {
  const seen = new Set<string>();
  const check = ({ path, found, isClosed, hasSlash }: Case) => {
    const described = routeOf(path, isClosed);
    const answer = safeParseLenient(described, urlOf(found, hasSlash));
    const pieces = parts(described).path;
    const isAlike = (name: string, index: number) =>
      pieces[index]?.kind !== "fixed" || pieces[index].name === name;
    const alike = found.map(isAlike);
    if (answer.success) {
      assert.equal(found.length, pieces.length);
      assert.ok(!alike.includes(false));
      assert.ok(isClosed === hasSlash || found.length === 0);
      return;
    }
    const { error } = answer;
    assert.ok(error.code === "NoMatch");
    seen.add(error.problem);
    if (error.problem === "otherName") {
      assert.equal(error.position, alike.indexOf(false));
      return;
    }
    assert.ok(!alike.includes(false));
    if (error.problem === "trailingSlash") {
      assert.equal(found.length, pieces.length);
      assert.notEqual(isClosed, hasSlash);
      return;
    }
    const isShort = error.problem === "tooShort";
    assert.equal(error.position, isShort ? found.length : pieces.length);
    assert.equal(pieces[error.position] !== undefined, isShort);
    assert.equal(found[error.position] === undefined, isShort);
  };
  await fc.assert(fc.property(cases, check), { numRuns: 2_000 });
  assert.equal(seen.size, 4);
});

await test("the text of a differing name never changes a failure", async () => {
  const unit = fc.constantFrom("a", "7", " ", "?", "#", "%", "é", "😀", "&");
  const other = fc.string({ unit }).map(end => "z" + encodeURIComponent(end));
  const check = (one: string, another: string, end: string) => {
    for (const read of [safeParse, safeParseLenient]) {
      const answer = (name: string) => [
        read(edit, `/users/7/${name}`),
        read(edit, `/${name}/${end}/${name}/${end}`),
        read(edit, `/users/7/edit/${name}`),
        read(edit, `/users/${name}`),
      ];
      assert.deepEqual(answer(one), answer(another));
      const shown = JSON.stringify(answer(one));
      assert.doesNotMatch(shown, /z|edit|users/u);
      assert.equal(shown.split("position").length, 5);
    }
  };
  await fc.assert(fc.property(other, other, other, check));
});

await test("a program's own conversion can hold a list in a path", () => {
  const ids = conversion<ReadonlyArray<number>>({
    read: written => {
      const data = written.split(",").map(Number);
      return data.every(Number.isSafeInteger) && data.join(",") === written
        ? { success: true, data }
        : { success: false, error: "whole numbers with commas between them" };
    },
    write: numbers => numbers.join(","),
  });
  const compare = route(["compare", param("ids", ids)]);
  const values = { path: { ids: [12, 15, 19] } };
  const url = "/compare/12%2C15%2C19";
  assert.deepEqual(safeRender(compare, values), { success: true, data: url });
  assert.deepEqual(parse(compare, url).path, values.path);
  assert.deepEqual(
    parseLenient(compare, "/compare/12,15,19").path,
    values.path,
  );
  assert.deepEqual(safeParse(compare, "/compare/12,15,19"), {
    success: false,
    error: { code: "OtherSpelling" },
  });
});
