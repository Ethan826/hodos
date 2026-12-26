import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { doubtfulNames } from "./windows-cases.fixtures.ts";
import { units } from "./windows-observations.fixtures.ts";

// The trial in `real-windows.fixtures.ts` makes each name by its full path.
// Both tested versions of Windows made `CON` and `CONIN$` that way as
// ordinary files, so the trial cannot tell a device from another name. A
// name with no folder in front of it can. `Path.GetFullPath` asks Windows for
// its path and opens nothing. For a device it gives `\\.\NUL`, and for another
// name a path in the current directory. Go recognizes devices in this way, in
// `src/internal/filepathlite/path_windows.go`.

/** Names that the job prints beside the doubtful ones, for comparison. */
const knownNames = [
  "NUL",
  "CON",
  "COM1",
  "LPT1",
  "CONIN$",
  "CONOUT$",
  "report",
];

/** Every name that the job asks Windows about. */
export const bareNames: ReadonlyArray<string> = [
  ...knownNames,
  "COM0",
  ...doubtfulNames,
];

/** Writes texts as numbers, which no console encoding can change. */
export const encodeTexts = (texts: ReadonlyArray<string>): string =>
  texts.map(text => units(text).join(",")).join(";");

/** Reads one text from each line of numbers. */
export const decodeLines = (output: string): ReadonlyArray<string> => {
  const decode = (line: string) =>
    String.fromCharCode(...line.split(",").map(Number));
  return output.trim().split(/\r?\n/).map(decode);
};

/** Whether Windows leads a path to a device instead of a folder. */
export const isDevicePath = (path: string): boolean =>
  path.startsWith("\\\\.\\");

const script = [
  "$ErrorActionPreference = 'Stop'",
  "foreach ($Units in ($env:HODOS_NAMES -split ';')) {",
  "  $Name = -join [char[]] [int[]] ($Units -split ',')",
  "  $Path = [IO.Path]::GetFullPath($Name)",
  "  ([int[]] $Path.ToCharArray()) -join ','",
  "}",
].join("\n");

/** The path that Windows gives to each bare name, in the same order. */
export const observeBareNames = (): ReadonlyArray<
  readonly [name: string, path: string]
> => {
  const result = spawnSync(
    "pwsh",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    {
      encoding: "utf8",
      env: { ...process.env, HODOS_NAMES: encodeTexts(bareNames) },
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const paths = decodeLines(result.stdout);
  assert.equal(paths.length, bareNames.length, result.stdout);
  return bareNames.map((name, index) => [name, paths[index] ?? ""]);
};
