import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Result, Schema } from "effect";
import { attempt } from "../../test/format/returns.ts";
import type { Ledger as Claims } from "./claims.fixtures.ts";
import {
  checkClaims,
  checkExamples,
  exampleDocuments,
  Ledger,
} from "./claims.fixtures.ts";
import { sentencesOf, testNames } from "./claims-documents.fixtures.ts";
import type { Example } from "./claims-examples.fixtures.ts";
import {
  examplesIn,
  hasOneService,
  outputOf,
} from "./claims-examples.fixtures.ts";
import { repository } from "./lint-fixtures.ts";

// `docs/claims.json` has every sentence of some sections of the documents.
// Beside each one it names the tests that show the sentence to be true, or
// says why no test can. So nobody can change a promise, add one or delete its
// test without looking at the list.
//
// The gate cannot tell whether a test shows what its sentence says. A person
// has to compare the two. It also does not read sections outside the list, and
// it does not notice a test that is skipped through a variable or from inside.

const read = (file: string): string | undefined => {
  const path = join(repository, file);
  return existsSync(path) ? readFileSync(path, "utf8") : undefined;
};
const readLedger = (): Claims => {
  const decode = Schema.decodeUnknownResult(Schema.fromJsonString(Ledger));
  const ledger = decode(read("docs/claims.json"));
  assert.ok(Result.isSuccess(ledger), JSON.stringify(ledger));
  return ledger.success;
};
const ledger = readLedger();

await test("each sentence in the list has its place and its tests", () => {
  assert.deepEqual(checkClaims(ledger, read), []);
  const claims = ledger.sections.flatMap(section => section.claims);
  const isTested = (claim: (typeof claims)[number]) => "tests" in claim;
  assert.ok(claims.length >= 133, String(claims.length));
  assert.ok(claims.filter(isTested).length >= 109);
});

await test("an example exception must name a checked document", () => {
  const exception = {
    document: "docs/example.md",
    line: "const name = posixPaths.segment(text);",
    why: "A reason.",
  };
  const oneSystem = [...ledger.oneSystem, exception];
  assert.deepEqual(checkClaims({ ...ledger, oneSystem }, read), [
    "docs/example.md, examples are not checked: " + exception.line,
  ]);
});

for (const [document, minimum] of exampleDocuments) {
  const title = "the examples run with both path services: " + document;
  await test(title, context => {
    const text = read(document) ?? "";
    const run = (example: Example) => {
      const outcome = attempt(() => outputOf(context, example));
      return "success" in outcome ? outcome.success : undefined;
    };
    assert.ok(examplesIn(text).filter(hasOneService).length >= minimum);
    assert.deepEqual(checkExamples(document, text, ledger.oneSystem, run), []);
  });
}

const page = [
  "# Page",
  "Not in the section.",
  "## Names",
  "Hodos refuses `..`. It keeps",
  "[case](https://example.test/a_b).",
  "",
  "It refuses:",
  "",
  "- a slash. Both kinds",
  "  count",
  "- NUL",
  "",
  "| Name | Answer |",
  "| --- | --- |",
  "| `a` | taken |",
  "",
  "```ts",
  "const code = 1;",
  "```",
  "### Below",
  "Also here.",
  "## Next",
  "Not here.",
].join("\n");

await test("a section gives each sentence, list item and table row", () => {
  assert.deepEqual(sentencesOf(page, "Names"), [
    "Hodos refuses `..`.",
    "It keeps case.",
    "It refuses:",
    "a slash.",
    "Both kinds count",
    "NUL",
    "| `a` | taken |",
    "Also here.",
  ]);
  assert.deepEqual(sentencesOf(page, "Next"), ["Not here."]);
  assert.equal(sentencesOf(page, "Nam"), undefined);
});

await test("the section of the title is the opening without a picture", () => {
  const picture = '<picture>\n  <img alt="A road. A crow.">\n</picture>';
  const opened = page.replace("Not in", picture + "\n\nIt opens. Not in");
  assert.deepEqual(sentencesOf(opened, "Page"), [
    "It opens.",
    "Not in the section.",
  ]);
});

const testFile = [
  'test("a slash fails", () => {});',
  'await test("two " + "parts", { concurrency: 2 }, () => {});',
  "context.test(`inside`, () => {});",
  'test("skipped", { skip: true }, () => {});',
  'test("later", { todo: "x" }, () => {});',
  'test(target + " computed", () => {});',
  '// test("in a comment", () => {});',
  "const text = 'test(\"in a text\", () => {})';",
  'other("not a test", () => {});',
  'pattern.test("a text for a regular expression");',
  'test("no body", { timeout: 1 });',
  'test("a named body", checkSlash);',
].join("\n");

await test("only tests that run, with a written name, are found", () => {
  const names = new Set([
    "a slash fails",
    "two parts",
    "inside",
    "a named body",
  ]);
  assert.deepEqual(testNames(testFile), names);
});

await test("literal skip options are read as Node reads them", () => {
  const code = [
    'test("quoted", { "skip": true }, () => {});',
    'test("computed key", { ["skip"]: "later" }, () => {});',
    'test("enabled", { skip: false }, () => {});',
  ].join("\n");
  assert.deepEqual(testNames(code), new Set(["enabled"]));
});

const files: Readonly<Record<string, string>> = {
  "page.md": "## Names\nA slash fails. Ask us.",
  "test/a.test.ts": testFile,
  // The check runs only files that end in `.test.ts`.
  "test/a.fixtures.ts": testFile,
  "docs/a.test.ts": testFile,
};
const readFixture = (file: string) => files[file];
const claimOf = (name: string) => ({
  sentence: "A slash fails.",
  tests: [{ file: "test/a.test.ts", name }] as const,
});
const advice = { sentence: "Ask us.", untested: "Advice." };
const problemsWith = (
  claims: Claims["sections"][number]["claims"],
  heading = "Names",
) => {
  const section = { document: "page.md", heading, claims };
  return checkClaims({ ...ledger, sections: [section] }, readFixture);
};

await test("the gate refuses each way to break the list", () => {
  const right = claimOf("a slash fails");
  assert.deepEqual(problemsWith([right, advice]), []);
  assert.deepEqual(problemsWith([claimOf("a slash"), advice]), [
    'test/a.test.ts has no test "a slash"',
  ]);
  assert.deepEqual(problemsWith([claimOf("skipped"), advice]), [
    'test/a.test.ts has no test "skipped"',
  ]);
  const elsewhere = { file: "test/a.fixtures.ts", name: "a slash fails" };
  const unrun = { sentence: "A slash fails.", tests: [elsewhere] as const };
  assert.deepEqual(problemsWith([unrun, advice]), [
    'test/a.fixtures.ts has no test "a slash fails"',
  ]);
  const beside = { file: "docs/a.test.ts", name: "a slash fails" };
  const outside = { sentence: "A slash fails.", tests: [beside] as const };
  assert.deepEqual(problemsWith([outside, advice]), [
    'docs/a.test.ts has no test "a slash fails"',
  ]);
  assert.deepEqual(problemsWith([right]), [
    "page.md, Names: not in the list: Ask us.",
  ]);
  const old = { sentence: "A slash passes.", untested: "Old." };
  assert.deepEqual(problemsWith([right, advice, old]), [
    "page.md, Names: no longer there: A slash passes.",
  ]);
  assert.deepEqual(problemsWith([right, advice], "Paths"), [
    "page.md, Paths: no such section",
  ]);
  assert.deepEqual(checkClaims({ ...ledger, sections: [] }, readFixture), [
    "the list has no sections",
  ]);
});

await test("a repeated sentence needs its own ledger entry", () => {
  const section = {
    document: "page.md",
    heading: "Names",
    claims: [claimOf("a slash fails"), advice],
  };
  const readRepeatedPage = (file: string) =>
    file === "page.md"
      ? "## Names\nA slash fails. Ask us. Ask us."
      : readFixture(file);
  assert.deepEqual(
    checkClaims({ ...ledger, sections: [section] }, readRepeatedPage),
    ["page.md, Names: not in the list: Ask us."],
  );
});

await test("a claim cannot name a test outside the check's folders", () => {
  const file = "test/../docs/a.test.ts";
  const readOutside = (name: string) =>
    name === file ? testFile : readFixture(name);
  const section = {
    document: "page.md",
    heading: "Names",
    claims: [
      {
        sentence: "A slash fails.",
        tests: [{ file, name: "a slash fails" }] as const,
      },
      advice,
    ],
  };
  assert.deepEqual(
    checkClaims({ ...ledger, sections: [section] }, readOutside),
    ['test/../docs/a.test.ts has no test "a slash fails"'],
  );
});

const exampleLine = "const name = posixPaths.segment(text);";
const examplePage = [
  "```ts",
  exampleLine,
  "```",
  "",
  "```text",
  "{ data: 'a/b' }",
  "```",
].join("\n");
const listed = { document: "page.md", line: exampleLine, why: "A reason." };

await test("the gate refuses an example that fails with one service", () => {
  const check = (
    printed: string | undefined,
    list: ReadonlyArray<typeof listed> = [],
  ) =>
    checkExamples("page.md", examplePage, list, ({ code }) => {
      assert.ok(code.includes("win32Paths.segment"));
      return printed;
    });
  const right = "{ data: 'a\\\\b' }\n";
  assert.deepEqual(check(right), []);
  const failure = "page.md, fails with the service of Windows: " + exampleLine;
  assert.deepEqual(check("{ data: 'a\\\\c' }\n"), [failure]);
  assert.deepEqual(check(undefined), [failure]);
  assert.deepEqual(check(undefined, [listed]), []);
  assert.deepEqual(check(right, [listed]), [
    "page.md, works on Windows, so it has no place in the list: " + exampleLine,
  ]);
  assert.deepEqual(check(right, [{ ...listed, line: "gone" }]), [
    "page.md, not in exactly one example: gone",
  ]);
});

await test("an example that shows a Windows service is not run again", () => {
  const isAlone = (code: string) => hasOneService({ code, output: "" });
  assert.equal(isAlone("posixPaths.segment(text)"), true);
  assert.equal(isAlone("posixPaths, win32Paths"), false);
  // It reads an archive with `posixPaths` and writes for either system.
  assert.equal(
    isAlone("posixPaths, Paths.layerPosix, Paths.layerWin32"),
    false,
  );
  assert.equal(isAlone("win32Paths.segment(text)"), false);
});
