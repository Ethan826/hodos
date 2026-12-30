import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, url, win32 } from "../../src/facade/index.ts";
import { assertPair } from "./pair-readings.ts";

const privateText = "private-document-134xyz";

const refusals = [
  {
    read: () => posix.segment(privateText + "/"),
    safe: () => posix.safeSegment(privateText + "/"),
    cause: { code: "ForbiddenCharacter", index: privateText.length },
    message: "ForbiddenCharacter",
  },
  {
    read: () => posix.directoryFrom([privateText, ".."]),
    safe: () => posix.safeDirectoryFrom([privateText, ".."]),
    cause: {
      code: "InvalidName",
      position: 1,
      reason: { code: "DotSegment", text: ".." },
    },
    message: "InvalidName, DotSegment",
  },
  {
    read: () => posix.parse("rel", "file", privateText + "/.."),
    safe: () => posix.safeParse("rel", "file", privateText + "/.."),
    cause: {
      code: "InvalidName",
      position: 1,
      reason: { code: "DotSegment", text: ".." },
    },
    message: "InvalidName, DotSegment",
  },
  {
    read: () => url.parseLenient("rel", "noTrailingSlash", privateText + "/%"),
    safe: () =>
      url.safeParseLenient("rel", "noTrailingSlash", privateText + "/%"),
    cause: { code: "InvalidEncoding", position: 1 },
    message: "InvalidEncoding",
  },
  {
    read: () => win32.share(privateText, "NUL"),
    safe: () => win32.safeShare(privateText, "NUL"),
    cause: { code: "InvalidShareName", reason: { code: "ReservedName" } },
    message: "InvalidShareName, ReservedName",
  },
];

for (const { read, safe, cause, message } of refusals) {
  await test("a refusal throws a plain Error with " + message, () => {
    const result = safe();
    assert.deepEqual(result, { success: false, error: cause });
    assert.ok(!JSON.stringify(result).includes(privateText));
    assertPair(result, read);
    assert.throws(read, {
      name: "Error",
      message: "Hodos refused the input: " + message,
      cause,
    });
    assert.throws(read, (error: unknown) => {
      assert.ok(typeof error === "object" && error !== null);
      assert.equal(Object.getPrototypeOf(error), Error.prototype);
      assert.ok("message" in error && "cause" in error);
      assert.ok(
        !JSON.stringify([error.message, error.cause]).includes(privateText),
      );
      return true;
    });
  });
}
