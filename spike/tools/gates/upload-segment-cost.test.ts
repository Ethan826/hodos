import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { facade, repository } from "./lint-fixtures.ts";

await test("overlength upload names return before normalization", () => {
  const example = [
    "import { posix } from " + JSON.stringify("./" + facade),
    'const text = "\u0301\u0316".repeat(150_000)',
    "const result = posix.safeUploadSegment(text)",
    "console.log(JSON.stringify(result.success ? null : result.error))",
  ].join("\n");
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", example],
    {
      cwd: repository,
      encoding: "utf8",
      timeout: 12_000,
    },
  );
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '{"code":"NameTooLong","bytes":600000}\n');
});
