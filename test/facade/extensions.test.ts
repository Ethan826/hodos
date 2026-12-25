import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import * as fc from "fast-check";
import type { Constructors, Target } from "../../src/facade/index.ts";
import * as hodos from "../../src/facade/index.ts";
import { extensionCases } from "./attack-extensions.ts";
import { nameOf } from "./name-arbitrary.ts";

const { posix, posixPaths, textOf, url, win32, win32Paths } = hodos;

const checkExtensions = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
) => {
  for (const { text, failure } of extensionCases) {
    await test(label + " refuses extension " + JSON.stringify(text), () => {
      assert.deepEqual(constructors.safeExtension(text), {
        success: false,
        error: failure,
      });
      assert.throws(
        () => constructors.extension(text),
        (thrown: unknown) => {
          assert.ok(typeof thrown === "object" && thrown !== null);
          assert.equal(Object.getPrototypeOf(thrown), Error.prototype);
          assert.ok("message" in thrown && "cause" in thrown);
          assert.equal(
            thrown.message,
            "Hodos refused the input: " + failure.code,
          );
          assert.deepEqual(thrown.cause, failure);
          return true;
        },
      );
    });
  }
  await test(label + " adds extensions without changing case", () => {
    const safe = constructors.safeExtension("TaR9");
    assert.ok(safe.success);
    const archive = pipe(
      "COM0",
      constructors.segment,
      constructors.withExtension(safe.data),
      constructors.withExtension(constructors.extension("Gz")),
    );
    assert.equal(textOf(archive), "COM0.TaR9.Gz");
    assert.ok(constructors.safeSegment("COM0.TaR9.Gz").success);
    const neighbor = constructors.segment("NULL");
    const suffixed = pipe(neighbor, constructors.withExtension(safe.data));
    assert.equal(textOf(suffixed), "NULL.TaR9");
  });
  await test(
    label + " preserves segment validity when adding extensions",
    async () => {
      const accepted = (text: string) => constructors.safeSegment(text).success;
      const names = nameOf(constructors);
      const extensions = fc.stringMatching(/^[A-Za-z0-9]+$/u);
      const check = (text: string, suffix: string) => {
        const extended = pipe(
          text,
          constructors.segment,
          constructors.withExtension(constructors.extension(suffix)),
        );
        assert.equal(textOf(extended), text + "." + suffix);
        assert.ok(accepted(textOf(extended)));
      };
      await fc.assert(fc.property(names, extensions, check));
    },
  );
};

await checkExtensions("POSIX", posix);
await checkExtensions("Windows", win32);
await checkExtensions("URL", url);
await checkExtensions("POSIX native", posixPaths);
await checkExtensions("Windows native", win32Paths);

await test("extension works past the upload length limit", () => {
  const extended = pipe(
    "a".repeat(255),
    win32.uploadSegment,
    win32.withExtension(win32.extension("txt")),
    textOf,
  );
  assert.equal(extended.length, 259);
  assert.ok(win32.safeSegment(extended).success);
  assert.ok(!win32.safeUploadSegment(extended).success);
  assert.deepEqual(win32.safeSegment("NUL"), {
    success: false,
    error: { code: "ReservedName" },
  });
});
