import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import { compose, segmentsOf } from "../../src/domain/path.ts";
import type { Segment } from "../../src/domain/segment.ts";
import type { DirectoryEndpoint, Target } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import type { Vocabulary } from "./fixtures.ts";
import { name, names, partsOf, win32, windowsRoots } from "./fixtures.ts";

const suite = async <T extends Target>(
  constructors: Constructors<T>,
  vocabulary: Vocabulary<T>,
  root: Path<T, "abs", DirectoryEndpoint<T>>,
) => {
  const { target, directory, file } = vocabulary;
  await test(target + " empty, root and file have specified parts", () => {
    assert.deepEqual(partsOf(constructors.empty), {
      target,
      anchor: "rel",
      endpoint: directory,
      texts: [],
    });
    assert.deepEqual(partsOf(root), {
      target,
      anchor: "abs",
      endpoint: directory,
      texts: [],
    });
    assert.deepEqual(partsOf(constructors.file(name(constructors, "a"))), {
      target,
      anchor: "rel",
      endpoint: file,
      texts: ["a"],
    });
  });

  await test(
    target + " directory preserves all names and agrees with its fold",
    async () => {
      const check = (texts: Array<string>) => {
        const admitted = names(constructors, texts);
        const path = constructors.directory(admitted);
        const add = (
          base: Path<T, "rel", DirectoryEndpoint<T>>,
          text: string,
        ) => compose(base, constructors.directory([name(constructors, text)]));
        const folded = texts.reduce(add, constructors.empty);
        assert.deepEqual(partsOf(path), {
          target,
          anchor: "rel",
          endpoint: directory,
          texts,
        });
        assert.deepEqual(partsOf(path), partsOf(folded));
      };
      check(["b", "a", "b", "c"]);
      const word = fc.array(
        fc.constantFrom(
          "a",
          "b",
          "é",
          "e\u0301",
          target === "win32" ? " a" : " ",
        ),
      );
      await fc.assert(fc.property(word, check));
    },
  );

  await test(target + " directory copies a caller-owned array", () => {
    const admitted = names(constructors, ["a", "b"]);
    assert.equal(Object.isFrozen(admitted), false);
    const path = constructors.directory(admitted);
    assert.equal(Object.isFrozen(admitted), false);
    admitted.splice(0, 2, name(constructors, "c"));
    assert.deepEqual(partsOf(path), {
      target,
      anchor: "rel",
      endpoint: directory,
      texts: ["a", "b"],
    });
    assert.notEqual(segmentsOf(path), admitted);
  });

  await test(target + " directory ignores a property beside the names", () => {
    const names = [name(constructors, "a"), name(constructors, "b")];
    const extra = name(constructors, "c");
    const more = [...names];
    Object.assign(more, {
      extra,
      "": extra,
      "1.5": extra,
      slice: extra,
      constructor: extra,
    });
    assert.deepEqual(segmentsOf(constructors.directory(more)), names);
    Reflect.deleteProperty(more, "0");
    const rest = segmentsOf(constructors.directory(more));
    assert.deepEqual(rest, names.slice(1));
  });

  await test(target + " directory keeps a name that loops do not see", () => {
    const names = [name(constructors, "a"), name(constructors, "b")];
    const list = [...names];
    Object.defineProperty(list, 0, { enumerable: false });
    assert.deepEqual(segmentsOf(constructors.directory(list)), names);
  });

  for (const missing of [undefined, null]) {
    await test(
      target + " directory keeps an item equal to " + String(missing),
      () => {
        const admitted = [
          name(constructors, "a"),
          missing,
          name(constructors, "b"),
        ];
        const countSegments = (items: ReadonlyArray<Segment<T>>) =>
          segmentsOf(constructors.directory(items)).length;
        const count: unknown = Reflect.apply(countSegments, undefined, [
          admitted,
        ]);
        assert.equal(count, 3);
      },
    );
  }

  await test(target + " directory skips holes in an ordinary array", () => {
    const admitted = new Array<Segment<T>>(4);
    admitted[0] = name(constructors, "a");
    admitted[2] = name(constructors, "c");
    assert.equal(Object.isFrozen(admitted), false);
    const path = constructors.directory(admitted);
    assert.equal(Object.isFrozen(admitted), false);
    const segments = segmentsOf(path);
    assert.equal(segments.length, 2);
    for (const segment of segments) {
      assert.ok(segment);
    }
    assert.deepEqual(partsOf(path), {
      target,
      anchor: "rel",
      endpoint: directory,
      texts: ["a", "c"],
    });
  });
};

await suite(
  posix,
  {
    target: "posix",
    directory: "dir",
    file: "file",
  },
  posix.root,
);
await suite(
  url,
  {
    target: "url",
    directory: "trailingSlash",
    file: "noTrailingSlash",
  },
  url.root,
);
for (const root of windowsRoots) {
  await suite(win32, { target: "win32", directory: "dir", file: "file" }, root);
}
