import assert from "node:assert/strict";
import type { Target } from "../../src/facade/index.ts";
import { append, posix, url, win32 } from "../../src/facade/index.ts";
import { posixPaths } from "../../src/facade/index.ts";

/** The parts of a path that decide whether a function takes it. */
export interface Kind {
  readonly target: Target;
  readonly anchor: "abs" | "rel";
  readonly endpoint: string;
}

/** A real path, with its kind written down by hand. */
export interface Sample {
  readonly path: object;
  readonly kind: Kind;
}

const nativeRoot = posixPaths.parse("abs", "dir", "/");

/** The four paths of a target, from its root and a file. */
const samplesOf = (
  target: Target,
  [root, empty, file, onRoot]: readonly [object, object, object, object],
): ReadonlyArray<Sample> => {
  const [directory, plain] =
    target === "url"
      ? (["trailingSlash", "noTrailingSlash"] as const)
      : (["dir", "file"] as const);
  return [
    { path: root, kind: { target, anchor: "abs", endpoint: directory } },
    { path: empty, kind: { target, anchor: "rel", endpoint: directory } },
    { path: file, kind: { target, anchor: "rel", endpoint: plain } },
    { path: onRoot, kind: { target, anchor: "abs", endpoint: plain } },
  ];
};

const posixFile = posix.file(posix.segment("a"));
const windowsFile = win32.file(win32.segment("a"));
const urlFile = url.file(url.segment("a"));
const nativeFile = posixPaths.file(posixPaths.segment("a"));
const drive = win32.drive("C");

/** One path of each target, anchor and endpoint. */
export const samples: ReadonlyArray<Sample> = [
  ...samplesOf("posix", [
    posix.root,
    posix.empty,
    posixFile,
    append(posix.root, posixFile),
  ]),
  ...samplesOf("win32", [
    drive,
    win32.empty,
    windowsFile,
    append(drive, windowsFile),
  ]),
  ...samplesOf("url", [
    url.root,
    url.empty,
    urlFile,
    append(url.root, urlFile),
  ]),
  ...samplesOf("native", [
    nativeRoot,
    posixPaths.empty,
    nativeFile,
    append(nativeRoot, nativeFile),
  ]),
];

const neverCalled = () => assert.fail("the input's own code ran");

/** Values that are no path, no name and no extension. */
export const strangers: ReadonlyArray<unknown> = [
  undefined,
  null,
  "",
  "a/b",
  "../etc",
  0,
  1n,
  NaN,
  true,
  Symbol("hodos/Path"),
  [],
  ["a"],
  {},
  Object.create(null),
  { target: "posix", text: "a" },
  { toString: neverCalled, valueOf: neverCalled, toJSON: neverCalled },
  () => "a",
  new Date(0),
  new Map(),
  structuredClone(posix.root),
  structuredClone(posix.segment("a")),
  JSON.parse(JSON.stringify(posix.root)),
];

/** One name of each target. */
export const names: Readonly<Record<Target, object>> = {
  posix: posix.segment("a"),
  win32: win32.segment("a"),
  url: url.segment("a"),
  native: posixPaths.segment("a"),
};

/** Calls a function without a check of its arguments' types. */
export const callWith =
  (called: unknown, ...input: ReadonlyArray<unknown>) =>
  (): unknown => {
    assert.ok(typeof called === "function");
    return Reflect.apply(called, undefined, input);
  };

/** The Error that a plain form throws for a failure. */
export const errorWith = (cause: { readonly code: string }) => ({
  name: "Error",
  message: "Hodos refused the input: " + cause.code,
  cause,
});
