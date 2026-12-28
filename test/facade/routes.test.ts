import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import type {
  RouteInput,
  SafeResult,
  UnreadableRoute,
} from "../../src/facade/routes/index.ts";
import {
  append,
  boolean,
  conversion,
  instant,
  integer,
  list,
  number,
  oneOf,
  optional,
  param,
  parse,
  parseLenient,
  parts,
  pattern,
  route,
  safeAppend,
  safeParse,
  safeParseLenient,
  safePattern,
  safeRender,
  safeRoute,
  text,
  withoutQuery,
  withTrailingSlash,
} from "../../src/facade/routes/index.ts";
import { thrownBy } from "./thrown.ts";

// The example of the documentation, and one or two examples of each public
// function from end to end. The rules are tested where the core has them.

const user = route(["users", param("user_id", integer)]);
const reports = append(
  user,
  route(["reports"], { page: optional(integer), tag: optional(list(text)) }),
);
const success = (data: unknown) => ({ success: true, data });
const failure = (error: unknown) => ({ success: false, error });

await test("one description writes, reads and gives the pattern", () => {
  assert.equal(pattern(reports), "/users/:user_id/reports");
  assert.deepEqual(
    safeRender(reports, {
      path: { user_id: 7 },
      query: { page: 2, tag: ["a", "b"] },
    }),
    success("/users/7/reports?page=2&tag=a&tag=b"),
  );
  assert.equal(parse(reports, "/users/7/reports?page=2").path.user_id, 7);
  assert.deepEqual(
    parseLenient(reports, "/users/7/reports?utm_source=mail&page=2"),
    {
      path: { user_id: 7 },
      query: { page: 2 },
      unknown: [["utm_source", "mail"]],
    },
  );
});

await test("every conversion passes through the entry", () => {
  const point = conversion<{ readonly x: number }>({
    read: written =>
      written === ""
        ? { success: false, error: "a point" }
        : { success: true, data: { x: Number(written) } },
    write: ({ x }) => String(x),
  });
  const all = route([param("tab", oneOf("edit", "view"))], {
    ratio: number,
    on: boolean,
    at: instant,
    point,
  });
  const values = {
    path: { tab: "edit" },
    query: { ratio: 1.5, on: true, at: new Date(0), point: { x: 3 } },
  } satisfies RouteInput<typeof all>;
  const written =
    "/edit?ratio=1.5&on=true&at=1970-01-01T00%3A00%3A00.000Z&point=3";
  assert.deepEqual(safeRender(all, values), success(written));
  assert.deepEqual(parse(all, written), values);
});

await test("the exact reader refuses what the lenient one accepts", () => {
  const url = "/users/7/reports?x=1";
  assert.deepEqual(
    safeParse(reports, url),
    failure({ code: "UnknownParameter" }),
  );
  assert.deepEqual(
    safeParse(reports, "/users/%37/reports"),
    failure({ code: "OtherSpelling" }),
  );
  assert.deepEqual(
    safeParseLenient(reports, url),
    success({ path: { user_id: 7 }, query: {}, unknown: [["x", "1"]] }),
  );
  assert.deepEqual(
    safeParse(reports, "/users/7/reports"),
    success({ path: { user_id: 7 }, query: {} }),
  );
});

await test("two routes join in both call styles, and keep both queries", () => {
  const first = route(["a"], { q: text });
  const second = route([param("id", text)], { r: text });
  const values = { path: { id: "x" }, query: { q: "1", r: "2" } };
  const written = success("/a/x?q=1&r=2");
  assert.deepEqual(safeRender(append(first, second), values), written);
  assert.deepEqual(safeRender(pipe(first, append(second)), values), written);
  for (const joined of [
    safeAppend(first, second),
    pipe(first, safeAppend(second)),
  ]) {
    assert.ok(joined.success);
    assert.deepEqual(safeRender(joined.data, values), written);
  }
});

await test("a trailing slash is part of the route", () => {
  const closed = withTrailingSlash(user);
  assert.deepEqual(
    safeRender(closed, { path: { user_id: 7 } }),
    success("/users/7/"),
  );
  assert.deepEqual(parse(closed, "/users/7/").path, { user_id: 7 });
  assert.deepEqual(
    safeParse(closed, "/users/7"),
    failure({ code: "NoMatch", problem: "trailingSlash" }),
  );
  assert.equal(pattern(closed), "/users/:user_id/");
  assert.equal(pattern(append(route(["x"]), closed)), "/x/users/:user_id/");
  assert.equal(pattern(withTrailingSlash(route([]))), "/");
  assert.equal(
    pattern(append(withTrailingSlash(route([])), user)),
    "/users/:user_id",
  );
});

await test("withoutQuery drops the parameters and keeps the slash", () => {
  const closed = withTrailingSlash(route(["a"], { q: text }));
  const bare = withoutQuery(closed);
  assert.deepEqual(safeRender(bare, {}), success("/a/"));
  assert.equal(pattern(bare), "/a/");
  assert.deepEqual(
    safeRender(closed, { query: { q: "x" } }),
    success("/a/?q=x"),
  );
});

await test("parts gives the names and the slash as data", () => {
  assert.deepEqual(parts(reports), {
    path: [
      { kind: "fixed", name: "users" },
      { kind: "parameter", name: "user_id" },
      { kind: "fixed", name: "reports" },
    ],
    hasTrailingSlash: false,
  });
  assert.deepEqual(parts(withTrailingSlash(route(["a b"]))), {
    path: [{ kind: "fixed", name: "a b" }],
    hasTrailingSlash: true,
  });
  assert.deepEqual(parts(withTrailingSlash(route([]))), {
    path: [],
    hasTrailingSlash: false,
  });
});

await test("a wrong description is data, or the cause of an Error", () => {
  const names: ReadonlyArray<string> = ["a/b"];
  const error = {
    code: "InvalidFixedName",
    position: 0,
    reason: { code: "ForbiddenCharacter", index: 1 },
  };
  assert.deepEqual(safeRoute(names), failure(error));
  assert.deepEqual(
    thrownBy(() => Reflect.apply(route, undefined, [names])),
    {
      message: "Hodos refused the input: InvalidFixedName, ForbiddenCharacter",
      cause: error,
    },
  );
});

await test("routes that cannot join are refused in every form", () => {
  const twice = { code: "RepeatedName", name: "user_id" };
  const closed = withTrailingSlash(user);
  const slash = { code: "EndsWithSlash" };
  const other = route([param("user_id", text)]);
  assert.deepEqual(safeAppend(user, other), failure(twice));
  assert.deepEqual(pipe(closed, safeAppend(route(["a"]))), failure(slash));
  const message = "Hodos refused the input: ";
  for (const call of [
    (): unknown => Reflect.apply(append, undefined, [closed, other]),
    (): unknown => Reflect.apply(append(other), undefined, [closed]),
  ]) {
    assert.deepEqual(thrownBy(call), {
      message: message + "EndsWithSlash",
      cause: slash,
    });
  }
});

await test("a pattern that routers do not share is refused", () => {
  const error = { code: "NoCommonPattern" };
  assert.deepEqual(safePattern(route(["a b"])), failure(error));
  assert.deepEqual(safePattern(user), success("/users/:user_id"));
  assert.deepEqual(
    thrownBy(() => pattern(route(["a:b"]))),
    {
      message: "Hodos refused the input: NoCommonPattern",
      cause: error,
    },
  );
});

await test("the plain readers throw the failure of the safe ones", () => {
  const calls: ReadonlyArray<
    readonly [() => unknown, SafeResult<unknown, UnreadableRoute>]
  > = [
    [() => parse(user, "/users/x"), safeParse(user, "/users/x")],
    [() => parseLenient(user, "/users/x"), safeParseLenient(user, "/users/x")],
  ];
  for (const [call, safe] of calls) {
    assert.ok(!safe.success);
    assert.deepEqual(thrownBy(call), {
      message: "Hodos refused the input: InvalidPathValue",
      cause: safe.error,
    });
  }
});

await test("the message of an Error has the codes inside a failure", () => {
  const search = route(["s"], { page: integer, q: text });
  const codesOf = (url: string) => thrownBy(() => parse(search, url)).message;
  const start = "Hodos refused the input: ";
  assert.equal(
    codesOf("/s?page=x"),
    start + "InvalidQuery, InvalidValue, MissingParameter",
  );
  assert.equal(
    codesOf("/%2F"),
    start + "InvalidPath, InvalidName, ForbiddenCharacter",
  );
});
