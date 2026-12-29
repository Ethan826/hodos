import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import type { TestContext } from "node:test";
import { append, posix, win32 } from "../../src/facade/index.ts";
import { attempt } from "../../test/format/returns.ts";
import type { Asked } from "./disk-names.fixtures.ts";

/** What the disk has after one attempt to create a file. */
export interface Observed {
  /** The code with which the system refused, such as `ENOENT`, or `none`. */
  readonly refusal: string;
  /**
   * The names on the way down, read from the disk. Each folder must have one
   * entry. Another number of entries stops the walk and is noted.
   */
  readonly listed: ReadonlyArray<string>;
  /** What the path of Hodos reads afterwards. */
  readonly content: string;
}

/** Makes an empty folder that the test removes at its end. */
export const temporaryFolder = (context: TestContext): string => {
  const made = mkdtempSync(join(tmpdir(), "hodos-disk-"));
  const folder = realpathSync.native(made);
  context.after(() => {
    rmSync(folder, { recursive: true });
  });
  return folder;
};

/** The path of an asked file, and of its folder, as Hodos writes them. */
const written = (root: string, { folders, name, check }: Asked) => {
  if (process.platform === "win32") {
    const base = win32.parseLenient("abs", "dir", root);
    const folder = append(base, win32.directoryFrom(folders));
    const file = append(folder, win32.file(win32[check](name)));
    return { folder: win32.render(folder), file: win32.render(file) };
  }
  const base = posix.parseLenient("abs", "dir", root);
  const folder = append(base, posix.directoryFrom(folders));
  const file = append(folder, posix.file(posix[check](name)));
  return { folder: posix.render(folder), file: posix.render(file) };
};

/** The code of an error of the file system. */
const codeOf = (error: unknown): string => {
  assert.ok(typeof error === "object" && error !== null && "code" in error);
  assert.ok(typeof error.code === "string");
  return error.code;
};

/**
 * Creates the folders one by one and then the file. Each of them must be new.
 * Gives `none`, or the code with which the system refused.
 */
export const createFile = (
  root: string,
  asked: Asked,
  content: string,
): string => {
  const { folders } = asked;
  const folderAt = (_: string, index: number) =>
    written(root, { ...asked, folders: folders.slice(0, index + 1) }).folder;
  const made = folders.map(folderAt);
  const { file } = written(root, asked);
  const create = () => {
    for (const folder of made) mkdirSync(folder);
    writeFileSync(file, content, { flag: "wx" });
  };
  const outcome = attempt(create);
  return "failure" in outcome ? codeOf(outcome.failure) : "none";
};

/** Follows the only entry of each folder, down to a file. */
const walk = (root: string): ReadonlyArray<string> => {
  const listed: Array<string> = [];
  let folder = root;
  for (;;) {
    const entries = readdirSync(folder, { withFileTypes: true });
    const [entry] = entries;
    if (entry === undefined || entries.length > 1) {
      return [...listed, `(${String(entries.length)} entries)`];
    }
    listed.push(entry.name);
    if (!entry.isDirectory()) return listed;
    folder += sep + entry.name;
  }
};

/** Creates one file in a new folder, and reads back what the disk then has. */
export const observe = (
  root: string,
  asked: Asked,
  content: string,
): Observed => {
  mkdirSync(root);
  const refusal = createFile(root, asked, content);
  if (refusal !== "none") return { refusal, listed: [], content: "" };
  const read = readFileSync(written(root, asked).file, "utf8");
  return { refusal, listed: walk(root), content: read };
};

/** The rules of a disk that decide what the right name is. */
export type System = NodeJS.Platform;

/**
 * macOS refuses a name with a character that Unicode has not assigned, such as
 * `unassigned`. No other refusal is expected on any system.
 */
const isKnownRefusal = (
  system: System,
  refusal: string,
  { folders, name }: Asked,
): boolean =>
  system === "darwin"
  && refusal === "EILSEQ"
  && /\p{Cn}/u.test([...folders, name].join(""));

/**
 * Whether the listed name is the asked one. Linux and Windows keep each unit.
 * An older disk of macOS (HFS+) stores `é` as `e` and an accent, which is
 * the normal form NFD, so on macOS that one other spelling is right too.
 */
const isSameName = (system: System, listed: string, asked: string): boolean =>
  listed === asked
  || (system === "darwin" && listed === asked.normalize("NFD"));

/** Says what is wrong with what the disk has, or nothing. */
export const problemsOf = (
  system: System,
  asked: Asked,
  content: string,
  { refusal, listed, content: read }: Observed,
): ReadonlyArray<string> => {
  if (isKnownRefusal(system, refusal, asked)) return [];
  if (refusal !== "none") return ["the disk refused it: " + refusal];
  const expected = [...asked.folders, asked.name];
  const isRight = (name: string, index: number) =>
    isSameName(system, listed[index] ?? "", name);
  const hasNames = listed.length === expected.length && expected.every(isRight);
  return [
    ...(hasNames ? [] : ["the disk has " + JSON.stringify(listed)]),
    ...(read === content ? [] : ["the path reads another file"]),
  ];
};
