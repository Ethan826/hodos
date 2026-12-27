import assert from "node:assert/strict";
import { test } from "node:test";
import { Exit, Schema } from "effect";
import * as forEffect from "../../src/facade/effect/index.ts";
import { callWith } from "./wrong-kinds.ts";

// The message of a schema says which path it expected. TypeScript refuses a
// wrong anchor or endpoint, but a program without types can pass a text from
// a request, and a message must not repeat it.

const fromOutside = "secret-token-from-a-request";

/** What the schema says about a value that is no path. */
const refusalOf = (anchor: unknown, endpoint: unknown): string => {
  const { PathFromString } = forEffect.posix;
  const schema = callWith(PathFromString, anchor, endpoint)();
  const exit = callWith(callWith(Schema.encodeUnknownExit, schema)(), 7)();
  assert.ok(Exit.isExit(exit) && Exit.isFailure(exit));
  return String(exit.cause);
};

await test("the message of a schema names the right words", () => {
  assert.match(refusalOf("rel", "file"), /Expected posix rel file path/u);
});

await test("the message of a schema does not repeat a wrong word", () => {
  for (const said of [
    refusalOf(fromOutside, "file"),
    refusalOf("rel", fromOutside),
  ]) {
    assert.match(said, /Expected posix (?:file|rel) path/u);
    assert.equal(said.includes(fromOutside), false);
  }
});

await test("the schema message checks each word in its own vocabulary", () => {
  assert.match(refusalOf("file", "dir"), /Expected posix dir path/u);
  assert.match(refusalOf("rel", "trailingSlash"), /Expected posix rel path/u);
  assert.match(refusalOf("rel", "abs"), /Expected posix rel path/u);
});
