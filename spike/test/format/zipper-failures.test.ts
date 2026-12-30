import assert from "node:assert/strict";
import { test } from "node:test";
import {
  missingEntry,
  nameTaken,
  noParent,
  repeatedName,
  secondParameter,
} from "../../src/domain/invalid-zipper.ts";
import * as posix from "../../src/domain/posix.ts";
import { checkPath, relativePathOf } from "../../src/domain/path-kind.ts";
import { getFailure } from "../../src/domain/result.ts";
import { notAnEntry } from "../../src/domain/zipper-kind.ts";
import {
  downFailure,
  entriesFailure,
  followFailure,
  insertFailure,
  parentFailure,
  renameFailure,
  routeEntriesFailure,
} from "../../src/format/public-zipper-failure.ts";
import { present } from "../domain/small-trees.ts";

await test("a failure has a code in place of its tag", () => {
  assert.deepEqual(downFailure(missingEntry()), { code: "MissingEntry" });
  assert.deepEqual(parentFailure(noParent()), { code: "NoParent" });
  assert.deepEqual(renameFailure(nameTaken()), { code: "NameTaken" });
  assert.deepEqual(entriesFailure(repeatedName(3)), {
    code: "RepeatedName",
    position: 3,
  });
  assert.deepEqual(entriesFailure(notAnEntry(2)), {
    code: "NotAnEntry",
    position: 2,
  });
  const both = { code: "SecondParameter", names: ["id", "tab"] };
  const problem = secondParameter("id", "tab");
  assert.deepEqual(insertFailure(problem), both);
  assert.deepEqual(routeEntriesFailure(problem), both);
});

await test("the failure of a path says which path was expected", () => {
  const check = checkPath(relativePathOf("url"));
  assert.deepEqual(followFailure(present(getFailure(check(posix.empty)))), {
    code: "NotAPath",
    expected: { target: "url", anchor: "rel" },
  });
});
