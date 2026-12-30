import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { run } from "./package.fixtures.ts";

/** A program of a document and what the document says that it prints. */
export interface Example {
  readonly code: string;
  readonly output: string;
}

const programWithOutput =
  /^```ts\n([\s\S]*?)^```\n\n```text\n([\s\S]*?)^```$/gm;

/** The programs of a document that have an output, in order. */
export const examplesIn = (document: string): ReadonlyArray<Example> => {
  const exampleOf = ([, code = "", output = ""]: RegExpExecArray) => ({
    code,
    output,
  });
  return [...document.matchAll(programWithOutput)].map(exampleOf);
};

/** The POSIX service's names in the four entries for paths, with partners. */
const partners: ReadonlyArray<readonly [posix: string, windows: string]> = [
  ["posixPaths", "win32Paths"],
  ["layerPosix", "layerWin32"],
  ["PosixPathsProvider", "Win32PathsProvider"],
];

/**
 * Whether a program uses a service of POSIX and none of Windows. A program with
 * both already prints what it does on Windows, and its output is tested.
 */
export const hasOneService = ({ code }: Example): boolean => {
  const usesPosix = ([posix]: readonly [string, string]) =>
    code.includes(posix);
  const usesWindows = ([, windows]: readonly [string, string]) =>
    code.includes(windows);
  return partners.some(usesPosix) && !partners.some(usesWindows);
};

/** The same program with the service of Windows. */
export const withWindowsService = ({ code, output }: Example): Example => {
  const swap = (text: string, [posix, windows]: readonly [string, string]) =>
    text.replaceAll(posix, windows);
  return { code: partners.reduce(swap, code), output };
};

const entries: Readonly<Record<string, string>> = {
  "hodos-path": "../../src/facade/index.ts",
  "hodos-path/effect": "../../src/facade/effect/index.ts",
  "hodos-path/fp-ts": "../../src/facade/fp-ts/index.ts",
  "hodos-path/neverthrow": "../../src/facade/neverthrow/index.ts",
};
const importedName = /(?<= from )"([^"]+)"/gu;

/** Names each imported module by its address, so any folder can run it. */
const withAddresses = (code: string): string => {
  const addressOf = (_: string, name: string) => {
    const entry = entries[name];
    const address =
      entry === undefined
        ? import.meta.resolve(name)
        : new URL(entry, import.meta.url).href;
    return JSON.stringify(address);
  };
  return code.replace(importedName, addressOf);
};

/** Runs a program and gives what it printed. */
export const outputOf = (context: TestContext, { code }: Example): string => {
  const folder = realpathSync.native(
    mkdtempSync(join(tmpdir(), "hodos-claims-")),
  );
  context.after(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const file = join(folder, "example.mts");
  writeFileSync(file, withAddresses(code));
  return run(process.execPath, [file], folder);
};

/**
 * The output with `/` for each separator of Windows, which `console.log`
 * writes as two backslashes inside a list or an object.
 */
export const withSlashes = (output: string): string =>
  output.replace(/\\{1,2}/gu, "/");
