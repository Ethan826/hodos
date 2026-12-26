import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, url, win32 } from "../../src/facade/index.ts";
import { ordinaryNames } from "./upload-ordinary-names.ts";

// A rule against attacks can also refuse names that people really use. This
// table keeps both kinds in view, so that a new rule shows its price.

for (const [label, text, fault] of ordinaryNames) {
  await test("ordinary upload name: " + label, () => {
    for (const { safeUploadSegment } of [posix, win32, url]) {
      const checked = safeUploadSegment(text);
      assert.deepEqual(checked.success ? undefined : checked.error, fault);
    }
  });
}

await test("the table has at least 60 different names", () => {
  const texts = new Set(ordinaryNames.map(([, text]) => text));
  assert.equal(texts.size, ordinaryNames.length);
  assert.ok(texts.size >= 60);
});
