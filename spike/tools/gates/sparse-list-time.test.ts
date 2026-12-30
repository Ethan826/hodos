import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

/** The longest list that JavaScript allows, with no item in it. */
const script = [
  'import { posix } from "./src/facade/index.ts";',
  "const holes = new Array(2 ** 32 - 1);",
  "console.log(posix.safeDirectoryFrom(holes).success);",
  "try {",
  "  posix.directory(holes);",
  "} catch (error) {",
  "  console.log(error.cause.code);",
  "}",
].join("\n");

/** Far more than a list with no items should need. */
const limit = 5000;

await test("a list of holes takes time in proportion to its items", () => {
  const repository = new URL("../../", import.meta.url);
  const printed = execFileSync(
    process.execPath,
    ["--input-type=module-typescript", "-e", script],
    {
      cwd: repository,
      encoding: "utf8",
      timeout: limit,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  assert.equal(printed, "false\nNotAList\n");
});
