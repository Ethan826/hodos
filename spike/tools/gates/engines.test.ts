import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// `engines` names the oldest Node line that is still maintained and on which
// the built library runs. With `>=24`, npm warns on Node 22, and pnpm and yarn
// refuse the install when engines are strict. The job `oldest-node` in
// .github/workflows/check.yml runs the packed library on the version below.

const manifest: unknown = JSON.parse(readFileSync("package.json", "utf8"));
const field = (name: string): unknown => {
  assert.ok(typeof manifest === "object" && manifest !== null);
  return Reflect.get(manifest, name);
};

await test("package.json admits the maintained Node 22 line", () => {
  assert.deepEqual(field("engines"), { node: ">=22" });
});

await test("package.json has the words that people search npm for", () => {
  assert.deepEqual(field("keywords"), [
    "path",
    "filename",
    "sanitize",
    "path-traversal",
    "zip-slip",
    "windows",
    "url",
    "routes",
    "typed-routes",
    "effect",
    "typescript",
  ]);
});
