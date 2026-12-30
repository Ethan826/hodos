import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

/** Milliseconds. A walk over every place of the list would take far longer. */
const timeout = 20_000;

/** The longest list that JavaScript allows, with no item in it. */
const script = [
  'import { list } from "./src/domain/combined-conversions.ts";',
  'import { describeRoute } from "./src/domain/route.ts";',
  'import { text } from "./src/format/conversions.ts";',
  'import { renderRoute } from "./src/format/route-render.ts";',
  "const route = describeRoute(['u'], { tag: list(text) });",
  "const holes = new Array(2 ** 32 - 1);",
  "const result = renderRoute(route.success, { query: { tag: holes } });",
  "console.log(result._tag);",
  "console.log(describeRoute(holes, {})._tag);",
].join("\n");

await test("a list of holes is refused with little memory and time", () => {
  const repository = new URL("../../", import.meta.url);
  const options = ["--max-old-space-size=64", "--input-type=module-typescript"];
  const printed = execFileSync(process.execPath, [...options, "-e", script], {
    cwd: repository,
    timeout,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  assert.equal(printed, "Failure\nFailure\n");
});
