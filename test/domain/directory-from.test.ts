import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { InvalidText } from "../../src/domain/invalid-text.ts";
import { equals, segmentsOf } from "../../src/domain/path.ts";
import type { Target } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import type { Vocabulary } from "./fixtures.ts";
import { partsOf, sameTexts, textsOf, win32 } from "./fixtures.ts";

/** Finds the first text that `segment` refuses, one text at a time. */
const expectedFailure = <T extends Target>(
  constructors: Constructors<T>,
  texts: ReadonlyArray<string>,
): InvalidText<T> | undefined => {
  for (const [position, text] of texts.entries()) {
    const result = constructors.segment(text);
    if ("failure" in result) return { position, reason: result.failure };
  }
  return undefined;
};

const suite = async <T extends Target>(
  constructors: Constructors<T>,
  vocabulary: Vocabulary<T>,
) => {
  const { target, directory } = vocabulary;
  const partsWith = (texts: ReadonlyArray<string>) => ({
    target,
    anchor: "rel",
    endpoint: directory,
    texts,
  });
  const madeFrom = (texts: ReadonlyArray<string>) => {
    const result = constructors.directoryFrom(texts);
    assert.ok("success" in result, "directoryFrom accepts the texts");
    return result.success;
  };

  await test(target + " directoryFrom keeps valid texts in order", () => {
    const last = target === "win32" ? " a" : " ";
    const texts = ["b", "a", "b", "é", "e\u0301", last];
    assert.deepEqual(partsOf(madeFrom(texts)), partsWith(texts));
  });

  await test(target + " directoryFrom makes empty from no texts", () => {
    assert.deepEqual(partsOf(madeFrom([])), partsWith([]));
    assert.equal(equals(madeFrom([]), constructors.empty), true);
  });

  await test(target + " directoryFrom gives only the first failure", () => {
    assert.deepEqual(constructors.directoryFrom(["srv", "a/b", "..", ""]), {
      _tag: "Failure",
      failure: {
        position: 1,
        reason: { _tag: "ForbiddenCharacter", index: 1 },
      },
    });
    assert.deepEqual(constructors.directoryFrom([""]), {
      _tag: "Failure",
      failure: { position: 0, reason: { _tag: "EmptySegment" } },
    });
  });

  await test(
    target + " directoryFrom agrees with segment on each text",
    async () => {
      const check = (texts: ReadonlyArray<string>) => {
        const failure = expectedFailure(constructors, texts);
        if (failure === undefined) {
          assert.deepEqual(partsOf(madeFrom(texts)), partsWith(texts));
        } else {
          assert.deepEqual(constructors.directoryFrom(texts), {
            _tag: "Failure",
            failure,
          });
        }
      };
      const text = fc.constantFrom(
        "a",
        "b",
        "a\\b",
        "\u0001",
        "/",
        "a/b",
        "",
        ".",
        "..",
        "x\ud800",
        "NUL",
        "a.",
      );
      await fc.assert(fc.property(fc.array(text, { maxLength: 4 }), check));
    },
  );

  await test(target + " directoryFrom skips holes and counts them", () => {
    const texts = new Array<string>(4);
    texts[0] = "a";
    texts[2] = "c";
    const makePath = () => madeFrom(texts);
    assert.doesNotThrow(makePath);
    assert.equal(segmentsOf(madeFrom(texts)).length, 2);
    assert.deepEqual(partsOf(madeFrom(texts)), partsWith(["a", "c"]));
    texts[3] = "";
    assert.deepEqual(constructors.directoryFrom(texts), {
      _tag: "Failure",
      failure: { position: 3, reason: { _tag: "EmptySegment" } },
    });
  });

  await test(target + " directoryFrom leaves the caller's array alone", () => {
    const texts = ["a", "b"];
    const path = madeFrom(texts);
    assert.equal(Object.isFrozen(texts), false);
    assert.deepEqual(texts, ["a", "b"]);
    texts.splice(0, 2, "c");
    assert.deepEqual(partsOf(path), partsWith(["a", "b"]));
  });

  await test(target + " directoryFrom takes 200,000 texts", () => {
    const count = 200_000;
    const texts = Array<string>(count).fill("a").concat("b");
    const check = () => {
      assert.equal(sameTexts(textsOf(madeFrom(texts)), texts), true);
      const refused = constructors.directoryFrom(texts.concat(""));
      // A failed deepEqual would print the whole path and exhaust memory.
      assert.ok("failure" in refused, "the last text is refused");
      assert.deepEqual(refused.failure, {
        position: count + 1,
        reason: { _tag: "EmptySegment" },
      });
    };
    assert.doesNotThrow(check);
  });

  await test(target + " directoryFrom counts holes in 200,000 slots", () => {
    const texts = new Array<string>(200_000);
    texts[0] = "a";
    texts[texts.length - 1] = "b";
    const check = () => {
      const { texts: actual, ...ends } = partsOf(madeFrom(texts));
      const { texts: expected, ...expectedEnds } = partsWith(["a", "b"]);
      assert.deepEqual(ends, expectedEnds);
      assert.equal(sameTexts(actual, expected), true);
      assert.equal(Object.isFrozen(texts), false);
      assert.equal(1 in texts, false);
      texts[texts.length - 1] = "..";
      const result = constructors.directoryFrom(texts);
      assert.ok("failure" in result);
      assert.deepEqual(result.failure, {
        position: texts.length - 1,
        reason: { _tag: "DotSegment", text: ".." },
      });
    };
    assert.doesNotThrow(check);
  });
};

await suite(posix, { target: "posix", directory: "dir", file: "file" });
await suite(url, {
  target: "url",
  directory: "trailingSlash",
  file: "noTrailingSlash",
});

await suite(win32, { target: "win32", directory: "dir", file: "file" });
