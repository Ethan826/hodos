import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import {
  compose,
  endpointOf,
  makePath,
  segmentsOf,
  startOf,
  targetOf,
} from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import type { AppendFor } from "./fixtures.ts";
import { names, win32, windowsRoots } from "./fixtures.ts";
import {
  associative,
  concatenation,
  fold,
  identity,
  stripReassembly,
  stripRoundTrip,
} from "./append-laws.ts";
import { labelOf, lawSuite, windowsWord, word } from "./law-suite.ts";

await lawSuite<"posix">("POSIX compose", posix, compose, posix.root);
await lawSuite<"url">("URL compose", url, compose, url.root);
for (const root of windowsRoots) {
  await lawSuite<"win32">(labelOf(root) + " compose", win32, compose, root);
}

/** Wrong composition that reverses the two words. */
const swapped = <T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) =>
  makePath({
    start: startOf(base),
    endpoint: endpointOf(child),
    segments: segmentsOf(child).concat(segmentsOf(base)),
  });

/** Wrong composition that keeps the first nonempty word. */
const firstNonempty = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) =>
  makePath({
    start: startOf(base),
    endpoint: endpointOf(child),
    segments:
      segmentsOf(base).length === 0 ? segmentsOf(child) : segmentsOf(base),
  });

const controlSuite = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  join: AppendFor<T>,
) => {
  await test(label + " is a lawful relative-directory monoid", async () => {
    const check = (
      first: Array<string>,
      second: Array<string>,
      third: Array<string>,
    ) => {
      const base = constructors.directory(names(constructors, first));
      const middle = constructors.directory(names(constructors, second));
      const child = constructors.directory(names(constructors, third));
      associative(join, base, middle, child);
      identity(join, constructors, base, child);
    };
    const words = targetOf(constructors.empty) === "win32" ? windowsWord : word;
    await fc.assert(fc.property(words, words, words, check));
  });

  await test(label + " violates concatenation, fold and strip", () => {
    const base = constructors.directory(names(constructors, ["a"]));
    const child = constructors.directory(names(constructors, ["b"]));
    const checkConcatenation = () => {
      concatenation(join, base, child);
    };
    const checkFold = () => {
      fold(join, base, child);
    };
    assert.throws(checkConcatenation, assert.AssertionError);
    assert.throws(checkFold, assert.AssertionError);
    const checkRoundTrip = () => {
      stripRoundTrip(join, constructors, base, child);
    };
    assert.throws(checkRoundTrip, assert.AssertionError);
    const path = constructors.directory(names(constructors, ["a", "b"]));
    const checkReassembly = () => {
      stripReassembly(join, constructors, base, path, true);
    };
    assert.throws(checkReassembly, assert.AssertionError);
  });
};

await controlSuite<"posix">("POSIX swapped", posix, swapped);
await controlSuite<"posix">("POSIX first nonempty", posix, firstNonempty);
await controlSuite<"url">("URL swapped", url, swapped);
await controlSuite<"url">("URL first nonempty", url, firstNonempty);
await controlSuite<"win32">("Windows swapped", win32, swapped);
await controlSuite<"win32">("Windows first nonempty", win32, firstNonempty);
