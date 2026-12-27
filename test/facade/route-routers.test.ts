import assert from "node:assert/strict";
import { test } from "node:test";
import * as FindMyWay from "effect/http/FindMyWay";
import {
  append,
  integer,
  optional,
  param,
  parts,
  pattern,
  route,
  safePattern,
  safeRender,
  safeRoute,
  text,
  withTrailingSlash,
} from "../../src/facade/routes/index.ts";

// The two routers that are installed here: the one that Effect's HttpRouter
// uses, and the URLPattern of the platform.

const base = "https://good.example";

/** Effect's settings: its own, which accept more URLs, and the strict ones. */
const settings = [{}, FindMyWay.strictConfig];

/** The parameters that Effect's router reads from a URL, decoded. */
const effectParams = (
  path: `/${string}`,
  url: string,
  options: (typeof settings)[number] = FindMyWay.strictConfig,
) => {
  const router = FindMyWay.make<string>(options);
  router.on("GET", path, path);
  const found = router.find("GET", url);
  return found === undefined ? undefined : { ...found.params };
};

/** The parameters that URLPattern reads, which it leaves escaped. */
const platformParams = (pathname: string, url: string) => {
  const found = new URLPattern({ pathname }).exec(url, base);
  if (found === null) return undefined;
  const decode = ([name, value]: readonly [string, string | undefined]) => [
    name,
    decodeURIComponent(value ?? ""),
  ];
  const groups = Object.entries(found.pathname.groups).map(decode);
  const params: unknown = Object.fromEntries(groups);
  return params;
};

/** The URL that a route writes. */
const written = (result: ReturnType<typeof safeRender>): string => {
  assert.ok(result.success);
  return result.data;
};

const matches = (
  path: `/${string}`,
  url: string,
  expected: Readonly<Record<string, string>>,
) => {
  for (const options of settings) {
    const read = effectParams(path, url, options);
    assert.deepEqual(read, expected, path + " " + url);
  }
  assert.deepEqual(platformParams(path, url), expected, path + " " + url);
};

const user = route(["users", param("user_id", integer)], {
  page: optional(integer),
});

await test("both routers read what a route writes", () => {
  const values = { path: { user_id: -7 }, query: { page: 2 } };
  const expected = { user_id: "-7" };
  matches(pattern(user), written(safeRender(user, values)), expected);
  const closed = withTrailingSlash(user);
  matches(pattern(closed), written(safeRender(closed, values)), expected);
  const root = route([]);
  matches(pattern(root), written(safeRender(root, {})), {});
  const long = append(route([param("_a1", text), "x"]), user);
  matches(
    pattern(long),
    written(safeRender(long, { path: { _a1: "é", user_id: 0 } })),
    { _a1: "é", user_id: "0" },
  );
});

await test("a strict router refuses the URLs of other routes", () => {
  for (const url of ["/users", "/users/7/", "/users/7/x", "/Users/7", "/"]) {
    assert.equal(effectParams(pattern(user), url), undefined, url);
    assert.equal(platformParams(pattern(user), url), undefined, url);
  }
});

/** Every ASCII character that a font draws, the space, and one letter more. */
const characters = [
  ...Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)),
  "é",
];

await test("every character of a value reaches both routers", () => {
  const page = route(["p", param("id", text)]);
  for (const character of characters) {
    const id = "a" + character;
    const result = safeRender(page, { path: { id } });
    assert.equal(result.success, !"/\\".includes(character), character);
    if (result.success) matches(pattern(page), result.data, { id });
  }
});

const safeRouteOf = (name: string) => {
  const result = safeRoute([name]);
  return result.success ? result.data : undefined;
};

await test("a fixed name has a pattern only if both routers read it", () => {
  const named = characters.flatMap(character => {
    const described = safeRouteOf("a" + character + "b");
    return described === undefined ? [] : [{ character, described }];
  });
  assert.equal(named.length, characters.length - 2);
  const isCommon = ({ described }: (typeof named)[number]) =>
    safePattern(described).success;
  const common = named.filter(isCommon);
  assert.equal(
    common.map(({ character }) => character).join(""),
    "-.0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~",
  );
  for (const { character, described } of common) {
    const url = written(safeRender(described, { path: {}, query: {} }));
    assert.equal(url, `/a${character}b`);
    matches(`/a${character}b`, url, {});
  }
});

await test("a colon in a fixed name would be a parameter", () => {
  const colon = route(["a:b"]);
  assert.deepEqual(safePattern(colon), {
    success: false,
    error: { code: "NoCommonPattern" },
  });
  assert.deepEqual(platformParams("/a:b", "/axyz"), { b: "xyz" });
});

await test("parts is enough to write the folder of Next.js", () => {
  const folder = parts(user).path.map(({ kind, name }) =>
    kind === "parameter" ? `[${name}]` : name,
  );
  assert.equal(folder.join("/"), "users/[user_id]");
});
