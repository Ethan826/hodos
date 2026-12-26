import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// The README says that `uploadSegment` refuses "invisible characters,
// except where a script such as Persian or an emoji needs them". These
// have no visible shape and are outside `Default_Ignorable_Code_Point`.
// The tests assume the decision that the README's sentence is the rule.

/** Characters that draw nothing: annotation marks and the blank braille. */
const blanks = ["\ufff9", "\ufffa", "\ufffb", "\u2800"];

for (const blank of blanks) {
  const code = blank.codePointAt(0)?.toString(16) ?? "";
  const title = `uploadSegment refuses the invisible U+${code} inside a name`;
  await test(title, () => {
    const result = posix.safeUploadSegment("a" + blank + "b");
    const answer = result.success ? { code: "accepted" } : result.error;
    const expected = { code: "InvisibleCharacter", index: 1 };
    assert.deepEqual(answer, expected);
  });
}
