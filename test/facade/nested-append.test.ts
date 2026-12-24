import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import type {
  Anchor,
  AnyPath,
  DirectoryEndpoint,
  Endpoint,
  Path,
  Target,
} from "../../src/facade/index.ts";
import { append, equals, posix, url, win32 } from "../../src/facade/index.ts";
import { textsOf } from "../domain/fixtures.ts";

interface NestedCase<T extends Target> {
  readonly root: Path<T, Anchor, DirectoryEndpoint<T>>;
  readonly last: Path<T, "rel", Endpoint<T>>;
  readonly anchor: Anchor;
  readonly end: Endpoint<T>;
  readonly text: string;
}

const assertPaths = <T extends Target>(
  paths: ReadonlyArray<AnyPath<T>>,
  render: (path: AnyPath<T>) => string,
  names: ReadonlyArray<string>,
  text: string,
) => {
  for (const path of paths) {
    assert.deepEqual(textsOf(path), names);
    assert.equal(render(path), text);
  }
};

await test("nested POSIX joins preserve order and spelling of names", () => {
  const first = posix.directory([posix.segment("first")]);
  const middle = posix.directory([posix.segment("middle")]);
  const lastName = posix.segment("last");
  const rows = [
    {
      root: posix.empty,
      last: posix.file(lastName),
      anchor: "rel",
      end: "file",
      text: "first/middle/last",
    },
    {
      root: posix.empty,
      last: posix.directory([lastName]),
      anchor: "rel",
      end: "dir",
      text: "first/middle/last/",
    },
    {
      root: posix.root,
      last: posix.file(lastName),
      anchor: "abs",
      end: "file",
      text: "/first/middle/last",
    },
    {
      root: posix.root,
      last: posix.directory([lastName]),
      anchor: "abs",
      end: "dir",
      text: "/first/middle/last/",
    },
  ] satisfies ReadonlyArray<NestedCase<"posix">>;
  for (const { root, last, anchor, end, text } of rows) {
    const base = append(root, first);
    assertPaths(
      [
        append(append(base, middle), last),
        append(base, append(middle, last)),
        append(append(append(root, first), middle), last),
        pipe(base, append(middle), append(last)),
      ],
      posix.render,
      ["first", "middle", "last"],
      text,
    );
    const same = posix.safeParse(anchor, end, text);
    assert.ok(same.success);
    assert.equal(equals(append(append(base, middle), last), same.data), true);
    assert.equal(equals(same.data, append(base, append(middle, last))), true);
    assert.equal(equals(append(base, last), append(middle, last)), false);
  }
});

await test("nested Windows joins preserve the order and spelling of names", () => {
  const first = win32.directory([win32.segment("first")]);
  const middle = win32.directory([win32.segment("middle")]);
  const lastName = win32.segment("last");
  const rows = [
    {
      root: win32.empty,
      last: win32.file(lastName),
      anchor: "rel",
      end: "file",
      text: "first\\middle\\last",
    },
    {
      root: win32.empty,
      last: win32.directory([lastName]),
      anchor: "rel",
      end: "dir",
      text: "first\\middle\\last\\",
    },
    {
      root: win32.drive("C"),
      last: win32.file(lastName),
      anchor: "abs",
      end: "file",
      text: "C:\\first\\middle\\last",
    },
    {
      root: win32.drive("C"),
      last: win32.directory([lastName]),
      anchor: "abs",
      end: "dir",
      text: "C:\\first\\middle\\last\\",
    },
  ] satisfies ReadonlyArray<NestedCase<"win32">>;
  for (const { root, last, anchor, end, text } of rows) {
    const base = append(root, first);
    assertPaths(
      [
        append(append(base, middle), last),
        append(base, append(middle, last)),
        append(append(append(root, first), middle), last),
        pipe(base, append(middle), append(last)),
      ],
      win32.render,
      ["first", "middle", "last"],
      text,
    );
    const same = win32.safeParse(anchor, end, text);
    assert.ok(same.success);
    assert.equal(equals(append(append(base, middle), last), same.data), true);
    assert.equal(equals(same.data, append(base, append(middle, last))), true);
    assert.equal(equals(append(base, last), append(middle, last)), false);
  }
});

await test("nested URL joins preserve the order and spelling of names", () => {
  const first = url.directory([url.segment("first")]);
  const middle = url.directory([url.segment("middle")]);
  const lastName = url.segment("last?");
  const rows = [
    {
      root: url.empty,
      last: url.file(lastName),
      anchor: "rel",
      end: "noTrailingSlash",
      text: "first/middle/last%3F",
    },
    {
      root: url.empty,
      last: url.directory([lastName]),
      anchor: "rel",
      end: "trailingSlash",
      text: "first/middle/last%3F/",
    },
    {
      root: url.root,
      last: url.file(lastName),
      anchor: "abs",
      end: "noTrailingSlash",
      text: "/first/middle/last%3F",
    },
    {
      root: url.root,
      last: url.directory([lastName]),
      anchor: "abs",
      end: "trailingSlash",
      text: "/first/middle/last%3F/",
    },
  ] satisfies ReadonlyArray<NestedCase<"url">>;
  for (const { root, last, anchor, end, text } of rows) {
    const base = append(root, first);
    assertPaths(
      [
        append(append(base, middle), last),
        append(base, append(middle, last)),
        append(append(append(root, first), middle), last),
        pipe(base, append(middle), append(last)),
      ],
      url.render,
      ["first", "middle", "last?"],
      text,
    );
    const same = url.safeParse(anchor, end, text);
    assert.ok(same.success);
    assert.equal(equals(append(append(base, middle), last), same.data), true);
    assert.equal(equals(same.data, append(base, append(middle, last))), true);
    assert.equal(equals(append(base, last), append(middle, last)), false);
  }
});
