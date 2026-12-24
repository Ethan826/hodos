import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import { fixtureProject } from "./lint-fixtures.ts";
import { tagGood, tagged } from "./lint-places.fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

const throwMessage = "Use Effect.fail with a tagged error, not throw.";
const prefix = "export const refuse = (message: string, cause: object) => {";
const permitted = prefix + "\n  throw new Error(message, { cause })\n}";
const badThrows = [
  "throw new Error(message)",
  "throw cause",
  "throw new TypeError(message, { cause })",
  "throw Error(message, { cause })",
  "throw new Error(message, { cause, extra: true })",
];

await test("only throwing.ts may throw the permitted Error", async context => {
  const throwing = "src/facade/throwing.ts";
  const sibling = "src/facade/other.ts";
  const files = {
    [throwing]: permitted,
    [sibling]: permitted,
  };
  const root = fixtureProject(context, files);
  const lint = new ESLint({ cwd: root });
  const results = await lint.lintFiles(Object.keys(files));
  for (const result of results) {
    const path = pathFromRoot(root, result.filePath);
    if (path === throwing) assert.deepEqual(result.messages, []);
    else assert.ok(result.messages.some(item => item.message === throwMessage));
  }
});

await test("throwing.ts refuses other throw expressions", async context => {
  const path = "src/facade/throwing.ts";
  const code = badThrows.map(
    (body, index) =>
      prefix.replace("refuse", "refuse" + String(index))
      + "\n  "
      + body
      + "\n}",
  );
  const root = fixtureProject(context, { [path]: code.join("\n") });
  const lint = new ESLint({ cwd: root });
  const [result] = await lint.lintFiles([path]);
  assert.ok(result !== undefined);
  const bans = result.messages.filter(item => item.message === throwMessage);
  assert.deepEqual(
    bans.map(item => item.line),
    [2, 5, 8, 11, 14],
  );
});

await test("only public-failure.ts can switch on a tag in Format", async context => {
  const format = "src/format/public-failure.ts";
  const sibling = "src/format/other.ts";
  const code = tagged + "export const read = (value: T) => value._tag";
  const root = fixtureProject(context, {
    [format]: tagGood + "\n" + code.replace(tagged, ""),
    [sibling]: tagGood,
  });
  const lint = new ESLint({ cwd: root });
  const results = await lint.lintFiles([format, sibling]);
  for (const result of results) {
    const path = pathFromRoot(root, result.filePath);
    const bans = result.messages.filter(
      item => item.ruleId === "no-restricted-syntax",
    );
    assert.deepEqual(
      bans.map(item => item.message),
      path === format
        ? ["Read _tag only as the discriminant of a switch."]
        : ["Do not read _tag; use Match.tag or a guard such as Schema.is."],
    );
  }
});
