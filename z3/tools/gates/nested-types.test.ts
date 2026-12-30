import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const prelude = [
  "import { append, equals, posix, win32, url }",
  '  from "../../src/facade/index.ts"',
  "import type { Path, Segment, Anchor, DirectoryEndpoint, Endpoint, Target }",
  '  from "../../src/facade/index.ts"',
  'import type { Exact } from "../../tools/gates/exact.ts"',
  'import { pipe } from "effect"',
];

const nested = (target: string, anchor: string, end: string) => {
  const root =
    anchor === "rel" ? "empty" : target === "win32" ? 'drive("C")' : "root";
  const directory = target === "url" ? "trailingSlash" : "dir";
  const prefix = [target, anchor, end].join("_");
  const base = target + "." + root;
  const child = target + ".empty";
  const last = end === directory ? child : `${target}.file(${target}Name)`;
  const expected = `Path<"${target}", "${anchor}", "${end}">`;
  const cases: ReadonlyArray<readonly [string, string]> = [
    [`append(append(${base}, ${child}), ${last})`, expected],
    [`append(append(append(${base}, ${child}), ${child}), ${last})`, expected],
    [`append(${base}, append(${child}, ${last}))`, expected],
    [`equals(append(${base}, ${last}), ${last})`, "boolean"],
    [`equals(${base}, append(${child}, ${last}))`, "boolean"],
    [`equals(${last}, append(${base}, ${last}))`, "boolean"],
    [`equals(append(${base}, ${last}), append(${child}, ${last}))`, "boolean"],
    [`equals(append(${base}, ${last}), append(${base}, ${last}))`, "boolean"],
    [`${target}.render(append(append(${base}, ${child}), ${last}))`, "string"],
    [`pipe(${base}, append(${child}), append(${last}))`, expected],
  ];
  const lines = [];
  for (const [index, [call, type]] of cases.entries()) {
    const variable = prefix + "_" + String(index);
    lines.push(
      `const ${variable} = ${call}`,
      `const check_${variable}: Exact<typeof ${variable}, ${type}> = true`,
    );
  }
  return lines;
};

for (const target of ["posix", "win32", "url"]) {
  await test("nested calls infer exact types for " + target, () => {
    const ends =
      target === "url" ? ["trailingSlash", "noTrailingSlash"] : ["dir", "file"];
    const lines = [
      ...prelude,
      `declare const ${target}Name: Segment<"${target}">`,
    ];
    for (const anchor of ["abs", "rel"]) {
      for (const end of ends) lines.push(...nested(target, anchor, end));
    }
    assert.deepEqual(
      compileText(lines.join("\n"), "test/facade/virtual.ts"),
      [],
    );
  });
}

await test("generic composition calls retain their signatures", () => {
  const lines = [
    ...prelude,
    "const calls = <T extends Target, A extends Anchor,"
      + " E extends Endpoint<T>>(",
    '  base: Path<T, A, DirectoryEndpoint<T>>, child: Path<T, "rel", E>) => {',
    "  const joined = append(base, child)",
    "  const curried = append(child)(base)",
    "  const direct = append<T, A, E>(base, child)",
    "  const piped = append<T, E>(child)(base)",
    "  const same = equals(joined, curried)",
    "  const explicit = equals<T>(direct, piped)",
    "  const appendValue: (a: typeof base, b: typeof child) =>",
    "    Path<T, A, E> = append",
    "  const curriedValue: (b: typeof child) => <B extends Anchor>(",
    "    a: Path<T, B, DirectoryEndpoint<T>>) => Path<T, B, E> = append",
    "  const equalsValue: (a: typeof joined, b: typeof curried) => boolean",
    "    = equals",
    "  const check: Exact<typeof joined, Path<T, A, E>> = true",
    "  const checkCurried: Exact<typeof curried, Path<T, A, E>> = true",
    "  const checkDirect: Exact<typeof direct, Path<T, A, E>> = true",
    "  const checkPiped: Exact<typeof piped, Path<T, A, E>> = true",
    "  const checkSame: Exact<typeof same, boolean> = true",
    "  const checkExplicit: Exact<typeof explicit, boolean> = true",
    "}",
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});

await test("nested composition refuses mismatched targets and ends", () => {
  const targets = ["posix", "win32", "url"];
  const declarations = [
    ...prelude,
    "declare const firstPath: typeof posix.empty | typeof url.empty",
    "declare const secondPath: typeof posix.empty | typeof url.empty",
    'declare const posixName: Segment<"posix">',
    'declare const win32Name: Segment<"win32">',
    'declare const urlName: Segment<"url">',
  ];
  const bad = [];
  const good = [];
  for (const target of targets) {
    const base = target + ".empty";
    const child = `append(${base}, ${base})`;
    const file = `${target}.file(${target}Name)`;
    const root = target === "win32" ? 'win32.drive("C")' : target + ".root";
    for (const other of targets) {
      if (target === other) continue;
      const cross = `append(${other}.empty, ${other}.empty)`;
      bad.push(
        `append(${child}, ${other}.empty)`,
        `append(${base}, ${cross})`,
        `equals(${child}, ${other}.empty)`,
        `equals(${base}, ${cross})`,
        `append(${child}, ${cross})`,
        `equals(${child}, ${cross})`,
      );
      good.push(
        `append(${child}, ${base})`,
        `append(${base}, ${child})`,
        `equals(${child}, ${base})`,
        `equals(${base}, ${child})`,
        `append(${child}, ${child})`,
        `equals(${child}, ${child})`,
      );
    }
    bad.push(
      `append(${child}, ${root})`,
      `append(${base}, append(${root}, ${base}))`,
      `append(append(${base}, ${file}), ${base})`,
    );
    good.push(
      `append(${child}, ${base})`,
      `append(${base}, ${child})`,
      `append(append(${base}, ${base}), ${file})`,
    );
  }
  bad.push(
    "append(append(posix.empty, posix.empty), firstPath)",
    "equals(append(posix.empty, posix.empty), secondPath)",
    "append(firstPath, append(posix.empty, posix.empty))",
    "equals(firstPath, append(posix.empty, posix.empty))",
  );
  good.push(
    "append(append(posix.empty, posix.empty), posix.empty)",
    "equals(append(posix.empty, posix.empty), posix.empty)",
    "append(posix.empty, append(posix.empty, posix.empty))",
    "equals(posix.empty, append(posix.empty, posix.empty))",
  );
  const diagnostic = (_line: string, index: number) => ({
    code: 2769,
    line: declarations.length + index + 1,
  });
  const filename = "test/facade/virtual.ts";
  assert.deepEqual(
    compileText([...declarations, ...bad].join("\n"), filename),
    bad.map(diagnostic),
  );
  assert.deepEqual(
    compileText([...declarations, ...good].join("\n"), filename),
    [],
  );
});
