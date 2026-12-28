import assert from "node:assert/strict";
import { test } from "node:test";
import { describeFailure } from "../../src/facade/routes/index.ts";
import { untyped } from "../format/returns.ts";
import { descriptionRefusals } from "./route-description-failures.ts";
import { refusals } from "./route-failures.ts";

for (const { call, error, sentence } of [...refusals, ...descriptionRefusals]) {
  await test("a route says: " + sentence, () => {
    assert.deepEqual(call(), { success: false, error });
    assert.equal(describeFailure(error), sentence);
  });
}

await test("a sentence for a reason that no route gives today", () => {
  const sentenceOf = (code: "NotText" | "InvalidRoot") =>
    describeFailure({ code: "InvalidPath", reason: { code } });
  assert.equal(
    sentenceOf("NotText"),
    "The path of the URL cannot be read. It is not a text.",
  );
  assert.equal(
    describeFailure({
      code: "InvalidPath",
      reason: { code: "WrongEndpoint", expected: "trailingSlash" },
    }),
    "The path of the URL cannot be read. It has another end.",
  );
  assert.equal(
    describeFailure({
      code: "InvalidFixedName",
      position: 0,
      reason: { code: "NotText" },
    }),
    "Name 1 of the path of the route cannot be a name in a "
      + "URL. It is not a text.",
  );
  assert.equal(
    describeFailure({ code: "NotAList" }),
    "The values to try are not a list.",
  );
  assert.equal(
    describeFailure({ code: "NotAFunction" }),
    "The comparison is not a function.",
  );
});

await test("what is no failure of this version gets a sentence too", () => {
  const later = { code: "Later", index: 1 };
  for (const value of [undefined, null, 7, "NoMatch", {}, later])
    assert.equal(
      untyped(describeFailure, value),
      "This is not a failure that this version of Hodos knows.",
    );
  assert.equal(
    untyped(describeFailure, { code: "toString" }),
    untyped(describeFailure, {}),
  );
});
