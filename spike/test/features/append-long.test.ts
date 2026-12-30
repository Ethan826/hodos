import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Target } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import { append } from "../../src/features/append.ts";
import { names, sameTexts, textsOf, win32 } from "../domain/fixtures.ts";

const longSuite = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
) => {
  const directory = (texts: ReadonlyArray<string>) =>
    constructors.directory(names(constructors, texts));

  await test(label + " appends 200,000-name paths", () => {
    const count = 200_000;
    const firstTexts = Array<string>(count).fill("a");
    const secondTexts = Array<string>(count).fill("b");
    const expected = firstTexts.concat(secondTexts);
    const checkLongPaths = () => {
      const first = directory(firstTexts);
      const second = directory(secondTexts);
      assert.equal(sameTexts(textsOf(append(first, second)), expected), true);
      assert.equal(sameTexts(textsOf(append(second)(first)), expected), true);
    };
    assert.doesNotThrow(checkLongPaths);
  });
};

await longSuite("POSIX", posix);
await longSuite("URL", url);
await longSuite("Windows", win32);
