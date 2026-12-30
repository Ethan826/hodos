import assert from "node:assert/strict";
import { test } from "node:test";
import type { NativePaths } from "../../src/facade/index.ts";
import { append, posixPaths, win32Paths } from "../../src/facade/index.ts";

const endpointOf = (entry: string) => (entry.endsWith("/") ? "dir" : "file");

/**
 * The recipe of "Plan where to unpack an archive" in docs/examples.md. An
 * archive writes its entries with slashes on every system, so `posixPaths`
 * reads them, and the system's own service writes the target.
 */
const targetOf = (paths: NativePaths, entry: string) => {
  const inside = posixPaths.safeParse("rel", endpointOf(entry), entry);
  if (!inside.success) return { refused: inside.error };
  const site = paths.directoryFrom(["site"]);
  const written = paths.safeRender(append(site, inside.data));
  assert.ok(written.success);
  return { written: written.data };
};

const placed = [
  { entry: "index.html", posix: "site/index.html", win32: "site\\index.html" },
  {
    entry: "img/logo.png",
    posix: "site/img/logo.png",
    win32: "site\\img\\logo.png",
  },
  { entry: "img/", posix: "site/img/", win32: "site\\img\\" },
];

for (const { entry, posix, win32 } of placed) {
  await test(`places ${entry} on both systems`, () => {
    assert.deepEqual(targetOf(posixPaths, entry), { written: posix });
    assert.deepEqual(targetOf(win32Paths, entry), { written: win32 });
  });
}

const nameAt = (position: number, reason: object) => ({
  code: "InvalidName",
  position,
  reason,
});

const refused = [
  { entry: "../x", fault: nameAt(0, { code: "DotSegment", text: ".." }) },
  { entry: "a/../x", fault: nameAt(1, { code: "DotSegment", text: ".." }) },
  { entry: "a/../", fault: nameAt(1, { code: "DotSegment", text: ".." }) },
  { entry: "/x", fault: { code: "WrongAnchor", expected: "rel" } },
  { entry: "/", fault: { code: "WrongAnchor", expected: "rel" } },
  { entry: "//server/docs/x", fault: { code: "InvalidRoot" } },
  {
    entry: "C:/x",
    fault: nameAt(0, { code: "ForbiddenCharacter", index: 1 }),
  },
  {
    entry: "a\\b",
    fault: nameAt(0, { code: "ForbiddenCharacter", index: 1 }),
  },
  { entry: "CON", fault: nameAt(0, { code: "ReservedName" }) },
  { entry: "", fault: nameAt(0, { code: "EmptySegment" }) },
  { entry: "a//b", fault: nameAt(1, { code: "EmptySegment" }) },
];

for (const { entry, fault } of refused) {
  await test(`refuses ${JSON.stringify(entry)} on both systems`, () => {
    assert.deepEqual(targetOf(posixPaths, entry), { refused: fault });
    assert.deepEqual(targetOf(win32Paths, entry), { refused: fault });
  });
}
