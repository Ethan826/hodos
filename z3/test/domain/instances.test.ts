import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { AnyPath, Path } from "../../src/domain/path.ts";
import { compose } from "../../src/domain/path.ts";
import type { Result } from "../../src/domain/result.ts";
import type {
  DirectoryEndpoint,
  FileEndpoint,
  Target,
} from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import type { Option } from "../../src/domain/option.ts";
import { none, some } from "../../src/domain/option.ts";
import { firstSome, optionMonad } from "../../src/domain/option-instances.ts";
import type { PathLambda } from "../../src/domain/path-instances.ts";
import {
  directoryAction,
  directoryMonoid,
  pathCategory,
} from "../../src/domain/path-instances.ts";
import { all, fail, succeed } from "../../src/domain/result.ts";
import { resultMonad } from "../../src/domain/result-instances.ts";
import {
  name,
  names,
  rootedPartsOf as partsOf,
  textsOf,
  win32,
  windowsRoots,
} from "./fixtures.ts";
import { checkAction, checkCategory, checkMonad, checkMonoid } from "./laws.ts";

const results: ReadonlyArray<Result<number, string>> = [
  succeed(0),
  succeed(1),
  succeed(2),
  fail("x"),
  fail("y"),
];
const options: ReadonlyArray<Option<number>> = [
  none(),
  some(0),
  some(1),
  some(2),
];

await test("Option obeys the functor, applicative and monad laws", () => {
  checkMonad(optionMonad, options);
});

await test("Result obeys the functor, applicative and monad laws", () => {
  checkMonad(resultMonad, results);
});

await test("Option and Result instances act on the specified values", () => {
  const increment = (value: number) => value + 1;
  const nextOption = (value: number) => some(increment(value));
  const nextResult = (value: number) => succeed(increment(value));
  assert.deepEqual(optionMonad.of(2), { _tag: "Some", value: 2 });
  assert.deepEqual(optionMonad.map(increment)(some(2)), nextOption(2));
  assert.deepEqual(optionMonad.flatMap(nextOption)(some(2)), nextOption(2));
  assert.deepEqual(optionMonad.ap(some(2))(some(increment)), nextOption(2));
  assert.deepEqual(optionMonad.ap(some(2))(none()), { _tag: "None" });
  assert.deepEqual(resultMonad.of(2), { _tag: "Success", success: 2 });
  assert.deepEqual(resultMonad.map(increment)(succeed(2)), nextResult(2));
  assert.deepEqual(resultMonad.flatMap(nextResult)(succeed(2)), nextResult(2));
  assert.deepEqual(
    resultMonad.ap(succeed(2))(succeed(increment)),
    nextResult(2),
  );
  const failedArgument: Result<number, string> = fail("argument");
  const failedFunction: Result<typeof increment, string> = fail("function");
  const applied = resultMonad.ap<string, number>(failedArgument)(
    failedFunction,
  );
  assert.deepEqual(applied, { _tag: "Failure", failure: "function" });
});

await test("the first present value is a monoid", () => {
  const read = (option: Option<number>) =>
    "value" in option ? [option.value] : [];
  const join = (first: Array<number>, second: Array<number>) =>
    first.length > 0 ? first : second;
  checkMonoid(firstSome<number>(), options, read, join);
});

await test("all agrees with a traverse by the applicative of Result", () => {
  const { ap, map, of } = resultMonad;
  const add = (list: ReadonlyArray<number>) => (value: number) => [
    ...list,
    value,
  ];
  const step = (
    list: Result<ReadonlyArray<number>, string>,
    value: Result<number, string>,
  ) => ap(value)(map(add)(list));
  const start: Result<ReadonlyArray<number>, string> = of([]);
  for (const first of results) {
    for (const second of results) {
      for (const list of [[], [first], [first, second]]) {
        assert.deepEqual(all(list), list.reduce(step, start));
      }
    }
  }
});

const suite = async <T extends Target>(
  target: T,
  constructors: Constructors<T>,
  roots: ReadonlyArray<Path<T, "abs", DirectoryEndpoint<T>>>,
) => {
  const words = [[], ["a"], ["b"], ["a", "b"], ["b", "a", "a"]];
  const directoryOf = (texts: ReadonlyArray<string>) =>
    constructors.directory(names(constructors, texts));
  const relative = words.map(directoryOf);
  const absoluteOf = (root: Path<T, "abs", DirectoryEndpoint<T>>) => {
    const underRoot = (texts: ReadonlyArray<string>) =>
      compose(root, directoryOf(texts));
    return words.map(underRoot);
  };
  const absolute = roots.flatMap(absoluteOf);
  const fileIn = (texts: ReadonlyArray<string>) =>
    compose(directoryOf(texts), constructors.file(name(constructors, "f")));
  const files = words.map(fileIn);
  const joinTexts = (first: Array<string>, second: Array<string>) => [
    ...first,
    ...second,
  ];
  const readParts = (path: AnyPath<T>) => partsOf(path);

  await test(target + " relative directories are a monoid", () => {
    checkMonoid(
      directoryMonoid(constructors.empty),
      relative,
      textsOf,
      joinTexts,
    );
  });

  await test(target + " relative directories act on absolute ones", () => {
    const join = (
      parts: ReturnType<typeof readParts>,
      texts: Array<string>,
    ) => ({ ...parts, texts: [...parts.texts, ...texts] });
    checkAction(directoryAction(constructors.empty), absolute, relative, {
      subject: readParts,
      move: textsOf,
      join,
    });
  });

  type Paths = PathLambda<T>;
  type End = DirectoryEndpoint<T>;
  type Parts = ReturnType<typeof readParts>;
  const joinParts = (first: Parts, second: Parts): Parts => ({
    ...first,
    endpoint: second.endpoint,
    texts: [...first.texts, ...second.texts],
  });
  await test(target + " paths are a category", () => {
    const category = pathCategory(constructors.empty);
    checkCategory<Paths, "rel", End, "abs", FileEndpoint<T>, Parts>(
      category,
      { before: absolute, between: relative, after: files },
      readParts,
      joinParts,
    );
    checkCategory<Paths, "rel", End, "rel", End, Parts>(
      category,
      { before: relative, between: relative, after: relative },
      readParts,
      joinParts,
    );
    checkCategory<Paths, "rel", End, "abs", End, Parts>(
      category,
      { before: absolute, between: relative, after: relative },
      readParts,
      joinParts,
    );
    checkCategory<Paths, "rel", End, "rel", FileEndpoint<T>, Parts>(
      category,
      { before: relative, between: relative, after: files },
      readParts,
      joinParts,
    );
  });
};

await suite("posix", posix, [posix.root]);
await suite("url", url, [url.root]);

await suite("win32", win32, windowsRoots);
