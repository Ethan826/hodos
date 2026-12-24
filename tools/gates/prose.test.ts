import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { repository } from "./lint-fixtures.ts";

/** Runs the prose gate on one file that has the given text. */
const gate = (context: TestContext, text: string) => {
  const directory = mkdtempSync(join(tmpdir(), "hodos-prose-"));
  context.after(() => {
    rmSync(directory, { recursive: true });
  });
  const file = join(directory, "page.md");
  writeFileSync(file, text);
  return spawnSync("bash", ["tools/prose/check.sh", file], {
    cwd: repository,
    encoding: "utf8",
  });
};

/** Two tells in one paragraph, which the linter blocks. */
const refused =
  "The core is pure, total and dependency-free. "
  + "The facade holds no decisions.";

await test("the prose gate refuses a blocking tell", context => {
  const result = gate(context, "# Page\n\n" + refused + "\n");
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /BLOCK/);
});

await test("the prose gate accepts plain prose", context => {
  const result = gate(context, "# Page\n\nThe facade calls the core.\n");
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

await test("the prose gate checks Markdown in an exported tree", context => {
  const directory = mkdtempSync(join(tmpdir(), "hodos-prose-export-"));
  context.after(() => {
    rmSync(directory, { recursive: true });
  });
  cpSync(join(repository, "tools/prose"), join(directory, "tools/prose"), {
    recursive: true,
  });
  cpSync(join(repository, ".gitignore"), join(directory, ".gitignore"));

  const page = join(directory, "page.md");
  const blockingPage = "# Page\n\n" + refused + "\n";
  writeFileSync(join(directory, "ignored.local.md"), blockingPage);
  writeFileSync(page, "# Page\n\nThe facade calls the core.\n");

  const checkExport = () =>
    spawnSync("bash", ["tools/prose/check.sh"], {
      cwd: directory,
      encoding: "utf8",
    });
  const accepted = checkExport();
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  assert.match(accepted.stdout, /prose: checked 2 file\(s\)/);

  writeFileSync(page, blockingPage);
  const rejected = checkExport();
  assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
  assert.match(rejected.stdout, /^page\.md:\d+:\d+ BLOCK /m);
});
