import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const path = "test/facade/virtual.ts";
const prelude = [
  "import { append, equals, posix, url, win32, targetOf, textOf }",
  '  from "../../src/facade/index.ts"',
  "import type { InvalidPath, InvalidText, Path, SafeResult, Segment }",
  '  from "../../src/facade/index.ts"',
  'import { pipe } from "effect"',
  'declare const posixName: Segment<"posix">',
  'declare const urlName: Segment<"url">',
  'declare const win32Name: Segment<"win32">',
  "declare const first: typeof posix | typeof url",
  "declare const second: typeof posix | typeof url",
  "const firstPath = first.directory([])",
  "const secondPath = second.directory([])",
];

interface Misuse {
  readonly bad: string;
  readonly good: string;
  readonly code: number;
  readonly repeated?: boolean;
  readonly additionalCode?: number;
}

/** Generates the same invalid composition in all three call forms. */
const appendCases = (
  base: string,
  child: string,
  goodBase: string,
  goodChild: string,
  repeated: ReadonlyArray<"curried" | "piped"> = [],
): ReadonlyArray<Misuse> => [
  {
    bad: `append(${base}, ${child})`,
    good: `append(${goodBase}, ${goodChild})`,
    code: 2769,
  },
  {
    bad: `append(${child})(${base})`,
    good: `append(${goodChild})(${goodBase})`,
    code: 2345,
    repeated: repeated.includes("curried"),
  },
  {
    bad: `pipe(${base}, append(${child}))`,
    good: `pipe(${goodBase}, append(${goodChild}))`,
    code: 2345,
    repeated: repeated.includes("piped"),
  },
];

const targetCases = (target: string, other: string): ReadonlyArray<Misuse> => {
  const base = target + ".empty";
  const file = `${target}.file(${target}Name)`;
  const cross = other + ".empty";
  const endpoint = target === "url" ? "trailingSlash" : "dir";
  const root = target === "win32" ? '.drive("C")' : ".root";
  const fakePath =
    `{ target: "${target}", anchor: "rel", `
    + `endpoint: "${endpoint}", segments: [] }`;
  const fakeName = `{ target: "${target}", text: "a" }`;
  return [
    ...appendCases(base, cross, base, base),
    ...appendCases(file, base, base, file),
    ...appendCases(base, target + root, base, base),
    ...appendCases(base, '"raw"', base, file, ["curried"]),
    ...appendCases('"raw"', base, base, base),
    { bad: `${target}.file("raw")`, good: file, code: 2345 },
    {
      bad: `${target}.directory(["raw"])`,
      good: `${target}.directory([${target}Name])`,
      code: 2322,
    },
    {
      bad: `${target}.directoryFrom([${target}Name])`,
      good: `${target}.directoryFrom(["raw"])`,
      code: 2322,
    },
    {
      bad: `append(${base}, ${target}.safeDirectoryFrom(["raw"]))`,
      good: `append(${base}, ${target}.directory([]))`,
      code: 2769,
    },
    { bad: `${target}.file([${target}Name])`, good: file, code: 2345 },
    { bad: `${target}.file(${other}Name)`, good: file, code: 2345 },
    {
      bad: `${target}.directory([${other}Name])`,
      good: `${target}.directory([${target}Name])`,
      code: 2322,
    },
    {
      bad: `equals(${base}, ${cross})`,
      good: `equals(${base}, ${base})`,
      code: 2769,
    },
    { bad: `targetOf(${target}Name)`, good: `targetOf(${base})`, code: 2345 },
    { bad: `textOf(${base})`, good: `textOf(${target}Name)`, code: 2345 },
    {
      bad: `${base}.pipe(append(${base}))`,
      good: `pipe(${base}, append(${base}))`,
      code: 2339,
    },
    { bad: `${target}.file(${fakeName})`, good: file, code: 2353 },
    {
      bad: `${target}.directory([${fakeName}])`,
      good: `${target}.directory([${target}Name])`,
      code: 2353,
    },
    {
      bad: `append(${base}, ${fakePath})`,
      good: `append(${base}, ${base})`,
      code: 2769,
    },
    {
      bad: `append(${fakePath})(${base})`,
      good: `append(${base})(${base})`,
      code: 2353,
      additionalCode: 2345,
    },
    {
      bad: `pipe(${base}, append(${fakePath}))`,
      good: `pipe(${base}, append(${base}))`,
      code: 2353,
    },
    {
      bad: `append(${fakePath}, ${base})`,
      good: `append(${base}, ${base})`,
      code: 2769,
    },
    {
      bad: `append(${base})(${fakePath})`,
      good: `append(${base})(${base})`,
      code: 2353,
    },
    {
      bad: `pipe(${fakePath}, append(${base}))`,
      good: `pipe(${base}, append(${base}))`,
      code: 2345,
    },
  ];
};

/** Misuses of the POSIX text functions. */
const textCases: ReadonlyArray<Misuse> = [
  { bad: "url.render(posix.empty)", good: "url.render(url.empty)", code: 2345 },
  { bad: "url.render(win32.empty)", good: "url.render(url.empty)", code: 2345 },
  {
    bad: 'url.parse("rel", "file", "a")',
    good: 'url.parse("rel", "noTrailingSlash", "a")',
    code: 2345,
  },
  {
    bad: 'url.parseLenient("rel", "dir", "a")',
    good: 'url.parseLenient("rel", "trailingSlash", "a/")',
    code: 2345,
  },
  {
    bad: "posix.render(url.empty)",
    good: "posix.render(posix.empty)",
    code: 2345,
  },
  { bad: 'posix.render("/a")', good: "posix.render(posix.root)", code: 2345 },
  {
    bad: 'posix.parse("abs", "trailingSlash", "/")',
    good: 'posix.parse("abs", "dir", "/")',
    code: 2345,
  },
  {
    bad: 'posix.parse("root", "dir", "/")',
    good: 'posix.parse("abs", "dir", "/")',
    code: 2345,
  },
  {
    bad: 'append(posix.root, posix.safeParse("rel", "dir", "a/"))',
    good: "append(posix.root, posix.empty)",
    code: 2769,
  },
  { bad: 'win32.drive("c")', good: 'win32.drive("C")', code: 2345 },
  { bad: 'win32.drive("CC")', good: 'win32.drive("C")', code: 2345 },
  { bad: 'win32.drive("1")', good: 'win32.drive("Z")', code: 2345 },
  { bad: "win32.root", good: 'win32.drive("C")', code: 2339 },
  {
    bad: "win32.render(posix.empty)",
    good: "win32.render(win32.empty)",
    code: 2345,
  },
  {
    bad: "win32.render(url.empty)",
    good: "win32.render(win32.empty)",
    code: 2345,
  },
  {
    bad: "posix.render(win32.empty)",
    good: "posix.render(posix.empty)",
    code: 2345,
  },
  {
    bad: 'posix.fromWin32(win32.drive("C"))',
    good: "posix.fromWin32(win32.empty)",
    code: 2345,
  },
  {
    bad: 'win32.parse("rel", "trailingSlash", "a")',
    good: 'win32.parse("rel", "dir", "a")',
    code: 2345,
  },
  {
    bad: 'win32.parseLenient("rel", "noTrailingSlash", "a")',
    good: 'win32.parseLenient("rel", "file", "a")',
    code: 2345,
  },
];

const misuses = [
  ...textCases,
  ...targetCases("posix", "url"),
  ...targetCases("url", "posix"),
  ...targetCases("win32", "posix"),
  ...targetCases("win32", "url"),
  ...targetCases("posix", "win32"),
  ...targetCases("url", "win32"),
  ...appendCases("firstPath", "secondPath", "posix.empty", "posix.empty", [
    "curried",
    "piped",
  ]),
  {
    bad: "equals(firstPath, secondPath)",
    good: "equals(url.empty, url.empty)",
    code: 2769,
  },
];

await test(
  "misuses fail on their exact lines and " + "corrected twins compile",
  () => {
    const badLine = (misuse: Misuse) => misuse.bad;
    const goodLine = (misuse: Misuse) => misuse.good;
    const diagnostics = (misuse: Misuse, index: number) => {
      const diagnostic = {
        code: misuse.code,
        line: prelude.length + index + 1,
      };
      if (misuse.additionalCode !== undefined) {
        return [diagnostic, { ...diagnostic, code: misuse.additionalCode }];
      }
      return misuse.repeated ? [diagnostic, diagnostic] : [diagnostic];
    };
    const bad = [...prelude, ...misuses.map(badLine)].join("\n");
    const good = [...prelude, ...misuses.map(goodLine)].join("\n");
    assert.deepEqual(compileText(bad, path), misuses.flatMap(diagnostics));
    assert.deepEqual(compileText(good, path), []);
  },
);

const exactPrelude = [
  ...prelude,
  'import type { Exact } from "../../tools/gates/exact.ts"',
  "const anyControl: Exact<any, string> = false",
  'const unionControl: Exact<"a" | "b", "a"> = false',
];

/** Each reader gives exactly the kind of path that it was asked for. */
const textTypes = (target: "posix" | "win32" | "url") => {
  const lines: Array<string> = [];
  const endpoints =
    target === "url" ? ["noTrailingSlash", "trailingSlash"] : ["file", "dir"];
  const readers = ["parse", "parseLenient", "safeParse", "safeParseLenient"];
  for (const reader of readers) {
    for (const anchor of ["rel", "abs"]) {
      for (const endpoint of endpoints) {
        const variable = [target, reader, anchor, endpoint].join("_");
        const call = `${target}.${reader}("${anchor}", "${endpoint}", "a")`;
        const path = `Path<"${target}", "${anchor}", "${endpoint}">`;
        const expected = reader.startsWith("safe")
          ? `SafeResult<${path}, InvalidPath<"${target}">>`
          : path;
        lines.push(
          `const ${variable} = ${call}`,
          `const check_${variable}: Exact<typeof ${variable}, `
            + `${expected}> = true`,
        );
      }
    }
  }
  return lines;
};

const exactCases = (target: string, file: string, directory: string) => {
  const lines = [
    `const ${target}_from = ${target}.directoryFrom(["raw"])`,
    `const check_${target}_from: Exact<typeof ${target}_from, `
      + `Path<"${target}", "rel", "${directory}">> = true`,
    `const ${target}_safe = ${target}.safeDirectoryFrom(["raw"])`,
    `const check_${target}_safe: Exact<typeof ${target}_safe, `
      + `SafeResult<Path<"${target}", "rel", "${directory}">, `
      + `InvalidText<"${target}">>> = true`,
  ];
  for (const [anchor, base] of [
    ["rel", "empty"],
    ["abs", target === "win32" ? 'drive("C")' : "root"],
  ] satisfies Array<[string, string]>) {
    for (const [endpoint, child] of [
      [directory, `${target}.empty`],
      [file, `${target}.file(${target}Name)`],
    ] satisfies Array<[string, string]>) {
      const start = `${target}.${base}`;
      const expected = `Path<"${target}", "${anchor}", "${endpoint}">`;
      const forms = [
        `append(${start}, ${child})`,
        `append(${child})(${start})`,
        `pipe(${start}, append(${child}))`,
      ];
      for (const [index, form] of forms.entries()) {
        const variable = `${target}_${anchor}_${endpoint}_${String(index)}`;
        lines.push(`const ${variable} = ${form}`);
        lines.push(
          `const check_${variable}: `
            + `Exact<typeof ${variable}, ${expected}> = true`,
        );
      }
    }
  }
  return lines;
};

await test("all composition results have exactly the specified type", () => {
  const lines = [
    ...exactPrelude,
    ...textTypes("posix"),
    ...textTypes("win32"),
    ...textTypes("url"),
    ...exactCases("posix", "file", "dir"),
    ...exactCases("url", "noTrailingSlash", "trailingSlash"),
    ...exactCases("win32", "file", "dir"),
  ];
  assert.deepEqual(compileText(lines.join("\n"), path), []);
});
