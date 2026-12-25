import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import * as main from "../../src/facade/index.ts";
import * as effect from "../../src/facade/effect/index.ts";
import * as fpTs from "../../src/facade/fp-ts/index.ts";

type Combine<Value> = (left: Value, right: Value) => Value;

const checkBinary = <Value>(
  identity: Value,
  combine: Combine<Value>,
  append: Combine<Value>,
  left: Value,
  middle: Value,
  right: Value,
) => {
  assert.deepEqual(combine(left, identity), left);
  assert.deepEqual(combine(identity, left), left);
  const expected = append(append(left, middle), right);
  assert.deepEqual(combine(combine(left, middle), right), expected);
  assert.deepEqual(combine(left, combine(middle, right)), expected);
};

const laws = async <Value>(
  target: string,
  make: (names: ReadonlyArray<string>) => Value,
  append: Combine<NoInfer<Value>>,
  monoid: { readonly concat: Combine<Value>; readonly empty: Value },
  reducer: {
    readonly combine: Combine<Value>;
    readonly combineAll: (values: Iterable<Value>) => Value;
  },
) => {
  const left = make(["left"]);
  const middle = make(["middle"]);
  const right = make(["right"]);
  const identity = make([]);
  const combineBoth = (first: Value, second: Value, third: Value) => {
    checkBinary(monoid.empty, monoid.concat, append, first, second, third);
    checkBinary(identity, reducer.combine, append, first, second, third);
  };
  // `con`, `prn`, `aux` and `nul`, which Windows reserves, need a later letter.
  const names = fc.stringMatching(/^[a-m]{2,8}$/);
  const directories = fc.array(names, { maxLength: 6 }).map(make);
  await test(
    target + " binary operations agree with ordered append",
    async () => {
      assert.deepEqual(monoid.empty, identity);
      assert.notDeepEqual(append(left, middle), append(middle, left));
      combineBoth(left, middle, right);
      await fc.assert(
        fc.property(directories, directories, directories, combineBoth),
      );
    },
  );
  await test(target + " reducer combines an iterable in input order", () => {
    assert.deepEqual(reducer.combineAll([]), identity);
    assert.deepEqual(
      reducer.combineAll([left, middle, right].values()),
      append(append(left, middle), right),
    );
  });
};

await laws(
  "POSIX",
  main.posix.directoryFrom,
  main.append,
  fpTs.posix.MonoidDirectory,
  effect.posix.ReducerAppend,
);
await laws(
  "Windows",
  main.win32.directoryFrom,
  main.append,
  fpTs.win32.MonoidDirectory,
  effect.win32.ReducerAppend,
);
await laws(
  "URL",
  main.url.directoryFrom,
  main.append,
  fpTs.url.MonoidDirectory,
  effect.url.ReducerAppend,
);
await laws(
  "native",
  main.posixPaths.directoryFrom,
  main.append,
  fpTs.native.MonoidDirectory,
  effect.posixPaths.ReducerAppend,
);

const checkEquality = <Value>(
  same: (left: Value, right: Value) => boolean,
  compare: (left: Value, right: Value) => boolean,
  value: Value,
  differences: ReadonlyArray<Value>,
) => {
  assert.ok(same(value, value));
  assert.equal(compare(value, value), same(value, value));
  for (const other of differences) {
    assert.ok(!same(value, other));
    assert.equal(compare(value, other), same(value, other));
  }
};

await test("Windows Eq distinguishes root, end and name changes", () => {
  const { parse } = main.win32;
  checkEquality(
    main.equals,
    fpTs.win32.EqPath.equals,
    parse("abs", "dir", "C:\\a\\"),
    [
      parse("abs", "dir", "D:\\a\\"),
      parse("abs", "file", "C:\\a"),
      parse("abs", "dir", "C:\\b\\"),
    ],
  );
});

await test("native Eq distinguishes root, end and name changes", () => {
  const { parse } = main.win32Paths;
  checkEquality(
    main.equals,
    fpTs.native.EqPath.equals,
    parse("abs", "dir", "C:\\a\\"),
    [
      parse("abs", "dir", "D:\\a\\"),
      parse("abs", "file", "C:\\a"),
      parse("abs", "dir", "C:\\b\\"),
    ],
  );
});

await test("POSIX Eq distinguishes anchor, end and name changes", () => {
  const { parse } = main.posix;
  checkEquality(
    main.equals,
    fpTs.posix.EqPath.equals,
    parse("abs", "dir", "/a/"),
    [
      parse("rel", "dir", "a/"),
      parse("abs", "file", "/a"),
      parse("abs", "dir", "/b/"),
    ],
  );
});

await test("URL Eq distinguishes anchors, ends and names independently", () => {
  const { parse } = main.url;
  checkEquality(
    main.equals,
    fpTs.url.EqPath.equals,
    parse("abs", "trailingSlash", "/a/"),
    [
      parse("rel", "trailingSlash", "a/"),
      parse("abs", "noTrailingSlash", "/a"),
      parse("abs", "trailingSlash", "/b/"),
    ],
  );
});
