import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as hodos from "../../src/facade/index.ts";
import {
  append,
  posix,
  posixPaths,
  segmentsOf,
  textOf,
  url,
  win32,
  win32Paths,
} from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import { fromEffect, fromFpTs, fromNeverthrow } from "./adapter-results.ts";
import type { Kind, Sample } from "./wrong-kinds.ts";
import {
  callWith,
  errorWith,
  names,
  samples,
  strangers,
} from "./wrong-kinds.ts";

// TypeScript refuses the wrong calls in this file, so they go through
// `Reflect.apply`. The table below states what each function takes, and every
// path of the four targets is tried on it.

/** The kinds of path that a function takes. A missing field takes both. */
type Needed = Partial<Kind>;

const fits = ({ kind }: Sample, needed: Needed) =>
  (needed.target ?? kind.target) === kind.target
  && (needed.anchor ?? kind.anchor) === kind.anchor
  && (needed.endpoint ?? kind.endpoint) === kind.endpoint;

const takers: ReadonlyArray<
  readonly [name: string, called: unknown, needed: Needed]
> = [
  ["posix.render", posix.render, { target: "posix" }],
  ["win32.render", win32.render, { target: "win32" }],
  ["url.render", url.render, { target: "url" }],
  ["win32.rootOf", win32.rootOf, { target: "win32" }],
  ["posixPaths.rootOf", posixPaths.rootOf, { target: "native" }],
  ["fromWin32", posix.fromWin32, { target: "win32", anchor: "rel" }],
  ["targetOf", hodos.targetOf, {}],
  ["anchorOf", hodos.anchorOf, {}],
  ["endpointOf", hodos.endpointOf, {}],
  ["segmentsOf", hodos.segmentsOf, {}],
];

for (const [name, called, needed] of takers) {
  await test(name + " refuses a value that is no path", () => {
    for (const value of [...strangers, ...Object.values(names)])
      assert.throws(callWith(called, value), errorWith({ code: "NotAPath" }));
  });

  await test(name + " takes the paths of its own kind only", () => {
    for (const sample of samples) {
      const call = callWith(called, sample.path);
      if (fits(sample, needed)) assert.doesNotThrow(call);
      else {
        const refusal = { code: "NotAPath", expected: needed };
        assert.throws(call, errorWith(refusal));
      }
    }
  });
}

/** The word of each target for a path that ends at a directory. */
const directoryWord = (target: string) =>
  target === "url" ? "trailingSlash" : "dir";

/** What `append` says about two paths, or `undefined` when they join. */
const appendRefusal = (base: Sample, child: Sample) => {
  const { target } = base.kind;
  const endpoint = directoryWord(target);
  if (base.kind.endpoint !== endpoint) return { target, endpoint };
  const expected = { target, anchor: "rel" } as const;
  return fits(child, expected) ? undefined : expected;
};

const joinLater = (child: unknown, base: unknown) => () =>
  callWith(callWith(append, child)(), base)();

await test("append takes a directory and a relative path of its target", () => {
  let joined = 0;
  for (const base of samples)
    for (const child of samples) {
      const expected = appendRefusal(base, child);
      const direct = callWith(append, base.path, child.path);
      const piped = joinLater(child.path, base.path);
      if (expected === undefined) {
        joined += 1;
        assert.deepEqual(piped(), direct());
      } else {
        const refusal = errorWith({ code: "NotAPath", ...{ expected } });
        assert.throws(direct, refusal);
        // `append(child)` alone already refuses an absolute child.
        if (child.kind.anchor === "rel") assert.throws(piped, refusal);
      }
    }
  assert.equal(joined, 16);
});

await test("append refuses an absolute child before it has a base", () => {
  const expected = { target: "posix", anchor: "rel" };
  assert.throws(
    callWith(append, posix.root),
    errorWith({ code: "NotAPath", ...{ expected } }),
  );
});

await test("append and equals refuse a value that is no path", () => {
  const refusal = errorWith({ code: "NotAPath" });
  assert.throws(callWith(append), refusal);
  for (const value of strangers) {
    assert.throws(callWith(append, value), refusal);
    assert.throws(callWith(append, value, posix.empty), refusal);
    assert.throws(callWith(append, posix.root, value), refusal);
    assert.throws(joinLater(posix.empty, value), refusal);
    assert.throws(callWith(hodos.equals, value, posix.root), refusal);
    assert.throws(callWith(hodos.equals, posix.root, value), refusal);
  }
});

await test("equals compares only two paths of one target", () => {
  for (const left of samples)
    for (const right of samples) {
      const call = callWith(hodos.equals, left.path, right.path);
      const { target } = left.kind;
      if (target === right.kind.target) assert.equal(call(), left === right);
      else
        assert.throws(
          call,
          errorWith({ code: "NotAPath", ...{ expected: { target } } }),
        );
    }
});

const objectOf = (value: unknown): object => {
  assert.ok(typeof value === "object" && value !== null);
  return value;
};

await test("the service writers return the failure, tagged by adapter", () => {
  const otherPaths = samples.filter(({ kind }) => kind.target !== "native");
  const rows = [
    ...strangers.map(value => ({ value, fields: {} })),
    ...otherPaths.map(({ path }) => ({
      value: path,
      fields: { expected: { target: "native" } },
    })),
  ];
  for (const { value, fields } of rows) {
    const plain = { code: "NotAPath", ...fields };
    const tagged = { _tag: "NotAPath", ...fields };
    for (const { safeRender } of [posixPaths, win32Paths])
      assert.deepEqual(callWith(safeRender, value)(), {
        success: false,
        error: plain,
      });
    const effect = callWith(forEffect.posixPaths.render, value)();
    assert.deepEqual(fromEffect(objectOf(effect)), { error: tagged });
    const reader = callWith(forFpTs.native.render, value)();
    const either = callWith(reader, forFpTs.Win32PathsProvider)();
    assert.deepEqual(fromFpTs(objectOf(either)), { error: tagged });
    const result = callWith(forNeverthrow.win32Paths.render, value)();
    assert.deepEqual(fromNeverthrow(objectOf(result)), { error: plain });
  }
});

await test("a path that a spread copied is still a path", () => {
  const copy = { ...append(posix.root, posix.directoryFrom(["a"])) };
  assert.equal(posix.render(append(copy, { ...posix.empty })), "/a/");
  assert.deepEqual(segmentsOf(copy).map(textOf), ["a"]);
});
