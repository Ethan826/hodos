import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Result, Schema } from "effect";
import { attempt } from "../../test/format/returns.ts";
import type { Ledger as Claims } from "./claims.fixtures.ts";
import { checkClaims, checkExamples, Ledger } from "./claims.fixtures.ts";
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
// has to compare the two. It also does not read sections outside the list.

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

const documents = ["README.md", "docs/examples.md"];

for (const document of documents) {
  const title = "the examples run with both path services: " + document;
  await test(title, context => {
    const text = read(document) ?? "";
    const run = (example: Example) => {
      const outcome = attempt(() => outputOf(context, example));
      return "success" in outcome ? outcome.success : undefined;
    };
    assert.ok(examplesIn(text).filter(hasOneService).length >= 3);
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
].join("\n");

await test("only tests that run, with a written name, are found", () => {
  const names = new Set(["a slash fails", "two parts", "inside"]);
  assert.deepEqual(testNames(testFile), names);
});

const files: Readonly<Record<string, string>> = {
  "page.md": "## Names\nA slash fails. Ask us.",
  "a.test.ts": testFile,
  // The check runs only files that end in `.test.ts`.
  "a.fixtures.ts": testFile,
};
const readFixture = (file: string) => files[file];
const claimOf = (name: string) => ({
  sentence: "A slash fails.",
  tests: [{ file: "a.test.ts", name }] as const,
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
    'a.test.ts has no test "a slash"',
  ]);
  assert.deepEqual(problemsWith([claimOf("skipped"), advice]), [
    'a.test.ts has no test "skipped"',
  ]);
  const elsewhere = { file: "a.fixtures.ts", name: "a slash fails" };
  const unrun = { sentence: "A slash fails.", tests: [elsewhere] as const };
  assert.deepEqual(problemsWith([unrun, advice]), [
    'a.fixtures.ts has no test "a slash fails"',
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
