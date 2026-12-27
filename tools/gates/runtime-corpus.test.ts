import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as library from "../../src/facade/index.ts";
import { answerLine } from "./corpus-answers.fixtures.ts";
import {
  answersNow,
  checkCorpus,
  corpusFolder,
  corpusSize,
} from "./corpus-files.fixtures.ts";
import { readFrom, unicodeVersion } from "./corpus-run.fixtures.ts";
import { sweeps, texts, unicodeSweeps } from "./corpus-texts.fixtures.ts";
import { repository } from "./lint-fixtures.ts";
import { run } from "./package.fixtures.ts";

// Hodos runs on several versions of Node and on Bun. They have different
// regular expression engines and different tables of Unicode. The corpus has
// the answer to about 5,000 texts of every function that reads text. Every
// runtime has to give the answers in `every-runtime.txt`, and those in the
// file of its Unicode version. This test asks the Node that runs it, and Bun.
//
// The gate cannot say that an answer is right, only that it has not changed.

const folder = join(repository, corpusFolder);
const read = readFrom(folder);
const files = answersNow(library, unicodeVersion);

await test("this Node gives the recorded answers", () => {
  assert.deepEqual(checkCorpus(files, read), []);
});

await test("Bun gives the recorded answers", () => {
  const output = run("bun", ["tools/gates/runtime-corpus.ts"], repository);
  assert.match(output, /^[1-9]\d* texts, Unicode \d+\.\d+\n$/u);
});

await test("the corpus has texts of every kind", () => {
  assert.ok(corpusSize >= 4_000, String(corpusSize));
  assert.ok(texts.length >= 700, String(texts.length));
  const isFull = ({ points }: (typeof sweeps)[number]) => points.length > 100;
  assert.ok([...sweeps, ...unicodeSweeps].every(isFull));
  const isUnicodeFile = (name: string) => name.startsWith("unicode-");
  const recorded = readdirSync(folder).filter(isUnicodeFile).sort();
  // Node 22.0.0, Node 24, Node 26, and Bun 1.5.0 on Linux and Windows. On
  // macOS, Bun has the Unicode version of the system.
  const versions = ["15.1", "16.0", "17.0", "18.0"];
  const fileOf = (version: string) => `unicode-${version}.txt`;
  assert.deepEqual(recorded, versions.map(fileOf));
});

await test("a changed answer is reported with both lines", () => {
  const changed = (name: string) =>
    read(name)?.replace("NameTooLong=256: upload", "NameTooLong=255: upload");
  const [title, before, after] = checkCorpus(files, changed);
  assert.equal(title, "every-runtime.txt has other answers:");
  assert.match(before ?? "", /^- .*NameTooLong=255: upload/u);
  assert.match(after ?? "", /^\+ .*NameTooLong=256: upload/u);
});

await test("a library with one other answer is reported", () => {
  const refuseStar: typeof library.posix.safeUploadSegment = text =>
    library.posix.safeUploadSegment(text === "\u2764\ufe0f.png" ? "/" : text);
  const posix = { ...library.posix, safeUploadSegment: refuseStar };
  const problems = checkCorpus(
    answersNow({ ...library, posix }, unicodeVersion),
    read,
  );
  assert.equal(problems[0], "every-runtime.txt has other answers:");
  assert.ok(problems.length > 1);
});

await test("a missing Unicode version names the command", () => {
  assert.deepEqual(checkCorpus(answersNow(library, "99.0"), read), [
    "unicode-99.0.txt is missing. "
      + "Record it: node tools/gates/runtime-corpus.ts record",
  ]);
});

await test("an empty recording is reported", () => {
  const empty = () => "";
  const isTitle = (line: string) => line.endsWith("has other answers:");
  assert.equal(checkCorpus(files, empty).filter(isTitle).length, 2);
});

await test("a line has every answer, or the number that follow", () => {
  assert.equal(
    answerLine(library, "NUL.txt"),
    "ok: posix.segment, url.segment, server, url rel file; "
      + "ReservedName: win32.segment, upload; 14 follow",
  );
  assert.equal(
    answerLine(library, "//a"),
    "ForbiddenCharacter@0: segment, upload; InvalidServer: server; "
      + "InvalidRoot: posix, win32, url, posixPaths; 4 follow",
  );
  // The two dot names are the only texts that a failure may repeat.
  assert.match(answerLine(library, ".."), /^DotSegment\{"text":"\.\."\}: /u);
  // An answer that no longer follows is written, and the number falls.
  const refuse: typeof library.win32Paths.safeSegment = () =>
    library.win32Paths.safeSegment("");
  const win32Paths = { ...library.win32Paths, safeSegment: refuse };
  assert.match(
    answerLine({ ...library, win32Paths }, "a"),
    /EmptySegment: win32Paths\.segment/u,
  );
});

await test("every name that win32.segment refuses is no upload", () => {
  const isRefused = (text: string) => !library.win32.safeSegment(text).success;
  const refused = texts.filter(isRefused);
  assert.ok(refused.length > 200, String(refused.length));
  const isUpload = (text: string) =>
    library.posix.safeUploadSegment(text).success;
  assert.deepEqual(refused.filter(isUpload), []);
});

await test("no failure repeats a refused text, but for the dot names", () => {
  const recorded = files.map(({ content }) => content).join("\n");
  const fields = recorded.match(/\{"[a-z]+":[^}]*\}/gu) ?? [];
  const dotNames = new Set(['{"text":"."}', '{"text":".."}']);
  assert.deepEqual(new Set(fields), dotNames);
});
