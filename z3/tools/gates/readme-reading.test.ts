import assert from "node:assert/strict";
import * as loose from "node:assert";
import { tmpdir } from "node:os";
import { posix as posixRules, win32 as win32Rules } from "node:path";
import { test } from "node:test";
import { inspect } from "node:util";
import { Result } from "effect";
import { right } from "fp-ts/lib/Either.js";
import { ok } from "neverthrow";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import {
  equals,
  posix,
  posixPaths,
  segmentsOf,
  textOf,
  url,
  win32,
  win32Paths,
} from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import { parts } from "../../src/facade/routes/index.ts";
import { conversions } from "../../test/facade/code-pages.fixtures.ts";
import { callWith, errorWith } from "../../test/facade/wrong-kinds.ts";
import { compileText } from "./compiler-fixture.ts";
import { refusalRows } from "./windows-refusals.fixtures.ts";

// Sentences of the README, most of them from the section on `parse` and
// `render`. The list in `docs/claims.json` ties each sentence to a test. These
// tests need more modules of Node than a test in `test/facade` may import.

const targets = { posix, win32, url, posixPaths, win32Paths };
const table = [
  ["parse", "safeParse"],
  ["parseLenient", "safeParseLenient"],
  ["segment", "safeSegment"],
  ["uploadSegment", "safeUploadSegment"],
  ["extension", "safeExtension"],
  ["directoryFrom", "safeDirectoryFrom"],
] as const;
const isFunction = (owner: object, name: string): boolean =>
  typeof Reflect.get(owner, name) === "function";

await test("every target has both forms of each function", () => {
  for (const [name, target] of Object.entries(targets)) {
    for (const form of table.flat()) {
      assert.ok(isFunction(target, form), `${name}.${form}`);
    }
    const isWindows = target === win32;
    assert.equal(isFunction(target, "share"), isWindows, name);
    assert.equal(isFunction(target, "safeShare"), isWindows, name);
  }
});

await test("a plain form throws what its safe form returns", () => {
  const wrongInputs = {
    parse: ["abs", "dir", "a"],
    parseLenient: ["abs", "dir", "a"],
    segment: [""],
    uploadSegment: [".a"],
    extension: ["a.b"],
    directoryFrom: [[""]],
  };
  for (const [plain, safe] of table) {
    const input = wrongInputs[plain];
    const refused = callWith(posix[safe], ...input)();
    assert.ok(typeof refused === "object" && refused !== null);
    assert.equal(Reflect.get(refused, "success"), false, safe);
    const cause: unknown = Reflect.get(refused, "error");
    assert.throws(callWith(posix[plain], ...input), { name: "Error", cause });
  }
  const read = posix.safeSegment("a");
  assert.deepEqual(read, { success: true, data: posix.segment("a") });
});

await test("parse reads the start and end that it is told", () => {
  const file = posix.parse("rel", "file", "docs/a");
  assert.equal(posix.render(file), "docs/a");
  assert.throws(() => posix.parse("abs", "file", "docs/a"));
  assert.throws(() => posix.parse("rel", "dir", "docs/a"));
});

await test("only parseLenient reads a directory without a separator", () => {
  const expected = posix.parse("abs", "dir", "/srv/data/");
  const read = posix.parseLenient("abs", "dir", "/srv/data");
  assert.ok(equals(read, expected));
  assert.equal(posix.safeParse("abs", "dir", "/srv/data").success, false);
  const paths = process.platform === "win32" ? win32Paths : posixPaths;
  for (const folder of [process.cwd(), tmpdir()]) {
    assert.ok(paths.safeParseLenient("abs", "dir", folder).success, folder);
  }
});

await test("the path services write only with safeRender", () => {
  for (const service of [posixPaths, win32Paths]) {
    assert.ok(isFunction(service, "safeRender"));
    assert.equal(isFunction(service, "render"), false);
  }
  const other = win32Paths.parse("abs", "file", "C:\\a");
  assert.equal(posixPaths.safeRender(other).success, false);
});

await test("the adapters use the plain names and their results", () => {
  const name = posix.segment("a");
  assert.deepEqual(forEffect.posix.segment("a"), Result.succeed(name));
  assert.deepEqual(forNeverthrow.posix.segment("a"), ok(name));
  assert.deepEqual(forFpTs.posix.segment("a"), right(name));
  for (const entry of [forEffect, forFpTs, forNeverthrow]) {
    for (const target of [entry.posix, entry.win32, entry.url]) {
      for (const [plain, safe] of table) {
        assert.ok(isFunction(target, plain), plain);
        assert.equal(isFunction(target, safe), false, safe);
      }
    }
  }
});

await test("append, file, render and drive have no safe form", () => {
  for (const target of [posix, win32, url]) {
    assert.equal(isFunction(target, "safeFile"), false);
    assert.equal(isFunction(target, "safeRender"), false);
    assert.equal(isFunction(target, "safeDrive"), false);
  }
  assert.equal(win32.render(win32.drive("C")), "C:\\");
  const refusal = errorWith({ code: "InvalidRoot" });
  assert.throws(callWith(win32.drive, "c"), refusal);
  assert.throws(callWith(win32.drive, "CD"), refusal);
});

await test("a failure has the index of the bad name and not its text", () => {
  const text = "/private-name/other/bad\0name";
  const read = posix.safeParse("abs", "file", text);
  assert.deepEqual(read, {
    success: false,
    error: {
      code: "InvalidName",
      position: 2,
      reason: { code: "ForbiddenCharacter", index: 3 },
    },
  });
});

await test("each kind of argument has its code", () => {
  const wrong: unknown = JSON.parse("7");
  const { file, withExtension } = posix;
  const extend = (extension: unknown) => {
    const withWrong = callWith(withExtension, extension)();
    return callWith(withWrong, posix.segment("a"))();
  };
  const rows = [
    [posix.segment, [wrong], "NotText"],
    [posix.render, [wrong], "NotAPath"],
    [posix.render, [win32.drive("C")], "NotAPath"],
    [file, [wrong], "NotAName"],
    [extend, [wrong], "NotAnExtension"],
    [parts, [wrong], "NotARoute"],
    [posix.directory, [wrong], "NotAList"],
    [posix.directory, [new Array(3)], "NotAList"],
    [win32.drive, [wrong], "InvalidRoot"],
    [win32.share, [wrong, "docs"], "InvalidServer"],
    [win32.share, ["server", wrong], "InvalidShareName, NotText"],
  ] as const;
  for (const [called, input, code] of rows) {
    const refusal = { message: "Hodos refused the input: " + code };
    assert.throws(callWith(called, ...input), refusal, code);
  }
});

const saved = posix.parse("abs", "file", "/docs/plan.txt");

await test("a path survives as text and not as a copied object", () => {
  const again = posix.parse("abs", "file", posix.render(saved));
  assert.ok(equals(again, saved));
  assert.equal(JSON.stringify(saved), "{}");
  assert.deepEqual(Object.keys(structuredClone(saved)), []);
  const copies: ReadonlyArray<unknown> = [
    JSON.parse(JSON.stringify(saved)),
    structuredClone(saved),
  ];
  for (const copy of copies) {
    const refusal = { message: "Hodos refused the input: NotAPath" };
    assert.throws(callWith(posix.render, copy), refusal);
  }
});

await test("equals and strict deepEqual compare paths, === does not", () => {
  const again = posix.parse("abs", "file", "/docs/plan.txt");
  const other = posix.parse("abs", "file", "/docs/other.txt");
  assert.ok(equals(saved, again));
  assert.equal(equals(saved, other), false);
  assert.notEqual(saved, again);
  assert.deepEqual(saved, again);
  assert.throws(() => {
    assert.deepEqual(saved, other);
  });
  const directory = win32.parse("rel", "dir", "docs\\");
  loose.deepEqual(saved, other);
  loose.deepEqual(saved, directory);
});

await test("console.log shows the names, and a template does not", () => {
  const shown = inspect(saved);
  for (const word of ["abs", "file", "docs", "plan.txt"]) {
    assert.ok(shown.includes(`'${word}'`), shown);
  }
  assert.equal(callWith(String, saved)(), "[object Object]");
  assert.deepEqual(segmentsOf(saved).map(textOf), ["docs", "plan.txt"]);
});

await test("an extension has only ASCII letters and digits", () => {
  const passes = (code: number) =>
    posix.safeExtension(String.fromCharCode(code)).success;
  const codes = Array.from({ length: 0x1_0000 }, (_, code) => code);
  const passing = codes.filter(passes).map(code => String.fromCharCode(code));
  const digits = "0123456789";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const expected = digits + letters + letters.toLowerCase();
  assert.equal(passing.join(""), expected);
  assert.ok(posix.safeExtension("json").success);
});

await test("directoryFrom and share read what the table says", () => {
  const folder = posix.directoryFrom(["docs", "a"]);
  assert.equal(posix.render(folder), "docs/a/");
  const share = win32.share("server", "docs");
  assert.equal(win32.render(share), "\\\\server\\docs\\");
});

await test("a Windows character set can turn \u0160 into a backslash", () => {
  const isBackslash = ({ character, result }: (typeof conversions)[number]) =>
    character === "\u0160" && result === "\\";
  assert.equal(conversions.filter(isBackslash).length, 1);
  // At the start it leads to the root of the drive. After other text it is
  // only one more folder inside the first one.
  const folder = "C:\\uploads";
  assert.equal(win32Rules.resolve(folder, "\\koda.pdf"), "C:\\koda.pdf");
  const inside = win32Rules.resolve(folder, "file-\\koda.pdf");
  assert.equal(inside, "C:\\uploads\\file-\\koda.pdf");
});

await test("path.join leaves the folder, and uploadSegment refuses", () => {
  const filename = "../../root/.ssh/authorized_keys";
  const joined = posixRules.join("/srv/uploads", filename);
  assert.equal(joined, "/root/.ssh/authorized_keys");
  assert.deepEqual(posixPaths.safeUploadSegment(filename), {
    success: false,
    error: { code: "ForbiddenCharacter", index: 2 },
  });
  for (const name of [".", ".."]) {
    assert.equal(posixPaths.safeUploadSegment(name).success, false, name);
  }
  assert.ok(posixPaths.safeUploadSegment("report.pdf").success);
});

await test("a name that can become the name of a device passes", () => {
  // A conversion that drops the accents gives the name of a device.
  const withoutAccents = (name: string) =>
    name.normalize("NFD").replace(/\p{M}/gu, "");
  for (const name of ["c\u00f2n.txt", "n\u00f9l.txt"]) {
    assert.ok(posix.safeUploadSegment(name).success, name);
    const converted = withoutAccents(name);
    assert.equal(posix.safeUploadSegment(converted).success, false, converted);
  }
  // An older Windows character set can have a dot in place of the bullet.
  const withDot = "NUL\u2022txt".replace("\u2022", ".");
  assert.ok(posix.safeUploadSegment("NUL\u2022txt").success);
  assert.equal(posix.safeUploadSegment(withDot).success, false, withDot);
});

/** The names in the README's table, with what .NET and Node made of each. */
const trialTable = [
  ["a:b", ["created", "a"], ["created", "a"]],
  ["a.", ["created", "a"], ["created", "a."]],
  ["NUL", ["created"], ["created", "NUL"]],
  ["a?b", ["IOException"], ["ENOENT"]],
  ["NUL.txt", ["created", "NUL.txt"], ["created", "NUL.txt"]],
] as const;

await test("the table of names has what the trial recorded", () => {
  for (const [name, dotnet, node] of trialTable) {
    const row = refusalRows.find(recorded => recorded.name === name);
    assert.ok(row !== undefined, name);
    const files = row.observations.slice(0, 2);
    const answers = files.map(({ outcome, listing }) => [
      outcome,
      ...listing.map(entry => entry.name),
    ]);
    assert.deepEqual(answers, [dotnet, node], name);
    assert.ok(posix.safeSegment(name).success, name);
    assert.equal(win32.safeSegment(name).success, false, name);
  }
});

await test("`url` refuses a query", () => {
  const read = url.safeParseLenient("abs", "noTrailingSlash", "/docs/a?q=1");
  assert.ok(!read.success);
  assert.equal(
    url.safeParse("abs", "noTrailingSlash", "/docs/a").success,
    true,
  );
});

await test("a join that makes no sense does not compile", () => {
  const prelude = [
    'import { append, posix, url } from "../../src/facade/index.ts";',
    'const folder = posix.parse("abs", "dir", "/a/");',
    'const file = posix.parse("rel", "file", "b");',
    'const other = posix.parse("abs", "file", "/b");',
    'const page = url.parse("rel", "noTrailingSlash", "b");',
    "append(folder, file);",
  ];
  const isRefused = (call: string) =>
    compileText([...prelude, call].join("\n"), "test/facade/virtual.ts")
      .map(({ line }) => line)
      .includes(prelude.length + 1);
  const senseless = [
    "append(folder, other);",
    "append(file, file);",
    "append(folder, page);",
    'append(folder, "b");',
  ];
  assert.deepEqual(senseless.filter(isRefused), senseless);
  assert.ok(!isRefused("append(folder, file);"));
  assert.ok(!isRefused("`${posix.render(folder)}/${posix.render(other)}`;"));
});
