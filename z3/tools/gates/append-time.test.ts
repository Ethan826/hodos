import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

/** Builds a deep directory one name at a time, as a walk of a disk does. */
const script = [
  'import { append, posix, segmentsOf } from "./src/facade/index.ts";',
  'const step = posix.directoryFrom(["a"]);',
  "let path = posix.root;",
  "for (let depth = 0; depth < 10_000; depth += 1)",
  "  path = append(path, step);",
  "console.log(segmentsOf(path).length);",
].join("\n");

/**
 * Each append copies the names before it, which is about half a second here.
 * Looking at each name again as well takes about ten.
 */
const limit = 5000;

await test("append copies the names and does not check them again", () => {
  const printed = execFileSync(
    process.execPath,
    ["--input-type=module-typescript", "-e", script],
    {
      cwd: new URL("../../", import.meta.url),
      encoding: "utf8",
      timeout: limit,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  assert.equal(printed, "10000\n");
});
