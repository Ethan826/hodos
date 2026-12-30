import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// TypeScript refuses both calls, so they go through `Reflect.apply`. The
// README says that no failure contains the caller's text, except `.` and
// `..`. In 1.0.1 `expected` was whatever the caller passed as the word. When
// the word is not one of the valid ones, the failure now has its code and no
// `expected`.

/** A text that a program might pass on from a request. */
const fromOutside = "secret-token-from-a-request";

await test("WrongAnchor does not repeat a word that is no anchor", () => {
  const read: unknown = Reflect.apply(posix.safeParse, undefined, [
    fromOutside,
    "dir",
    "a/",
  ]);
  assert.equal(JSON.stringify(read).includes(fromOutside), false);
});

await test("WrongEndpoint does not repeat a word that is no endpoint", () => {
  const read: unknown = Reflect.apply(posix.safeParse, undefined, [
    "rel",
    fromOutside,
    "a/",
  ]);
  assert.equal(JSON.stringify(read).includes(fromOutside), false);
});
