import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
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
import { describeFailure, quote } from "./corpus-lines.fixtures.ts";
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
const recordCommand = "node tools/gates/runtime-corpus.ts record";

await test("this Node gives the recorded answers", () => {
  assert.deepEqual(checkCorpus(files, read, recordCommand), []);
});

await test("Bun gives the recorded answers", () => {
  const output = run("bun", ["tools/gates/runtime-corpus.ts"], repository);
  assert.match(output, /^[1-9]\d* texts, Unicode \d+\.\d+\n$/u);
});

const program = "tools/gates/runtime-corpus.ts";

await test("the corpus command refuses an unknown mode", () => {
  const check = () => run(process.execPath, [program, "chek"], repository);
  assert.throws(check, {
    message: /^child exception or exit 1\nUnknown corpus mode "chek"/u,
  });
});

await test("a run of ten backslashes is counted as ten characters", () => {
  assert.equal(quote("\\".repeat(10)), String.raw`"\\{x10}"`);
});

await test("a run does not start inside the escape before it", () => {
  assert.equal(quote("\n" + "n".repeat(10)), String.raw`"\nn{x10}"`);
  assert.equal(quote("\0" + "0".repeat(9)), String.raw`"\u0000000000000"`);
  assert.equal(quote("\0".repeat(10)), String.raw`"\u0000{x10}"`);
  assert.equal(quote("\t".repeat(12)), String.raw`"\t{x12}"`);
});

await test("a run of five backslashes is written in full", () => {
  assert.equal(quote("\\".repeat(5)), String.raw`"\\\\\\\\\\"`);
});

for (const name of ["node", "bun"]) {
  await test("a run fails without its recording: " + name, context => {
    const empty = mkdtempSync(join(tmpdir(), "hodos-corpus-"));
    context.after(() => {
      rmSync(empty, { recursive: true });
    });
    const command = name === "node" ? process.execPath : name;
    const check = () => run(command, [program, "check", empty], repository);
    const checkFailure = (error: unknown): boolean => {
      assert.ok(typeof error === "object" && error !== null);
      assert.ok("message" in error && typeof error.message === "string");
      const [status, firstProblem] = error.message.split("\n");
      assert.equal(status, "child exception or exit 1");
      assert.equal(
        firstProblem,
        `every-runtime.txt is missing. Record it: ${name} ${program} record`,
      );
      return true;
    };
    assert.throws(check, checkFailure);
    const otherExit = () =>
      checkFailure(new Error("child exception or exit 2"));
    assert.throws(otherExit, { actual: "child exception or exit 2" });
    const recorded = run(command, [program, "record", empty], repository);
    assert.match(recorded, /^[1-9]\d* texts, Unicode/u);
  });
}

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
  const [title, before, after] = checkCorpus(files, changed, recordCommand);
  assert.equal(title, "every-runtime.txt has other answers:");
  assert.match(before ?? "", /^- .*NameTooLong=255: upload/u);
  assert.match(after ?? "", /^\+ .*NameTooLong=256: upload/u);
});

await test("a library with one other answer is reported", () => {
  const refuseHeart: typeof library.posix.safeUploadSegment = text =>
    library.posix.safeUploadSegment(text === "\u2764\ufe0f.png" ? "/" : text);
  const posix = { ...library.posix, safeUploadSegment: refuseHeart };
  const problems = checkCorpus(
    answersNow({ ...library, posix }, unicodeVersion),
    read,
    recordCommand,
  );
  assert.equal(problems[0], "every-runtime.txt has other answers:");
  assert.ok(problems.length > 1);
});

await test("a missing Unicode version names the command", () => {
  assert.deepEqual(
    checkCorpus(answersNow(library, "99.0"), read, recordCommand),
    [
      "unicode-99.0.txt is missing. "
        + "Record it: node tools/gates/runtime-corpus.ts record",
    ],
  );
});

await test("an empty recording is reported", () => {
  const empty = () => "";
  const isTitle = (line: string) => line.endsWith("has other answers:");
  assert.equal(
    checkCorpus(files, empty, recordCommand).filter(isTitle).length,
    2,
  );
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

await test("a failure with one more field is written with it", () => {
  const failure = { code: "InvalidName", position: 1 };
  assert.equal(describeFailure(failure), "InvalidName@1");
  const more = { ...failure, index: 3, actualText: "a" };
  assert.equal(
    describeFailure(more),
    'InvalidName@1{"index":3,"actualText":"a"}',
  );
});

await test("a wrong-anchor failure with a new field is recorded", () => {
  const safeParse: typeof library.posix.safeParse = (anchor, end, text) => {
    const result = library.posix.safeParse(anchor, end, text);
    if (result.success || result.error.code !== "WrongAnchor") return result;
    return { success: false, error: { ...result.error, actualText: text } };
  };
  const posix = { ...library.posix, safeParse };
  const answer = answerLine({ ...library, posix }, "a");
  const failure = 'WrongAnchor{"expected":"abs","actualText":"a"}';
  assert.ok(answer.includes(failure + ": posix.strict abs dir"), answer);
});

await test("a changed answer in a group of four breaks the group", () => {
  const safeParse: typeof library.win32.safeParse = (anchor, end, text) => {
    const toRead = anchor === "abs" && end === "dir" ? "a" : text;
    return library.win32.safeParse(anchor, end, toRead);
  };
  const win32 = { ...library.win32, safeParse };
  const answer = answerLine({ ...library, win32 }, "//a");
  assert.match(answer, /win32\.strict abs file/u);
});

await test("deeply nested failure fields are recorded", () => {
  interface NestedFailure {
    readonly code: string;
    readonly reason?: NestedFailure;
  }
  const depth = 10_000;
  const wrap = (reason: NestedFailure): NestedFailure => ({
    code: "InvalidName",
    reason,
  });
  const failure = Array.from({ length: depth }).reduce<NestedFailure>(wrap, {
    code: "EmptySegment",
  });
  assert.equal(
    describeFailure(failure),
    "InvalidName(".repeat(depth) + "EmptySegment" + ")".repeat(depth),
  );
});

await test("no failure repeats a refused text, but for the dot names", () => {
  const recorded = files.map(({ content }) => content).join("\n");
  const fields = recorded.match(/\{"[^"]+":[^}]*\}/gu) ?? [];
  const dotNames = new Set(['{"text":"."}', '{"text":".."}']);
  assert.deepEqual(new Set(fields), dotNames);
});
