import assert from "node:assert/strict";
import { test } from "node:test";
import { win32 } from "../../src/facade/index.ts";

// An independent reference for the Windows name rules: CPython's
// `ntpath._isreservedname`, transcribed from
// lines 300 to 333 of CPython v3.14.0.
// https://github.com/python/cpython/blob/v3.14.0/Lib/ntpath.py#L300-L333

const reservedCharacter = /["*:<>?|/\\]|(?!\u007f)(?=\p{ASCII})\p{Cc}/u;
const digits = Array.from("123456789\u00b9\u00b2\u00b3");
const comName = (digit: string) => "COM" + digit;
const lptName = (digit: string) => "LPT" + digit;
const reservedNames = new Set([
  ...["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"],
  ...digits.map(comName),
  ...digits.map(lptName),
]);

/** A dot or space at the end, a reserved character, or a device name. */
const pythonReserves = (name: string): boolean => {
  if (/[. ]$/.test(name)) return name !== "." && name !== "..";
  if (reservedCharacter.test(name)) return true;
  const stem = name.replace(/\..*$/su, "").replace(/ +$/u, "");
  return reservedNames.has(stem.toUpperCase());
};

const nearNames = ["COM0", "LPT0", "COM10", "NULL", "CONIN", "CLOCK$"];
const bases = [...reservedNames, ...nearNames, "CO", "a"];
const starts = ["", " ", "x", "."];
const endings = [
  ...["", " ", "  ", ".", ".txt", " .txt", "  .tar.gz", ".txt "],
  ...[":", ":x", "0", "x", " x", "$", ".a.b", "\t"],
];
const spellings = (base: string) => [
  base,
  base.toLowerCase(),
  base.slice(0, 1) + base.slice(1).toLowerCase(),
];
const around = (base: string) => {
  const withStart = (start: string) => {
    const withEnding = (ending: string) => start + base + ending;
    return endings.map(withEnding);
  };
  return starts.flatMap(withStart);
};
const names = bases.flatMap(spellings).flatMap(around);

const hodosReserves = (name: string) => !win32.safeSegment(name).success;

await test("win32.segment and CPython agree on the name table", () => {
  const isDisputed = (name: string) =>
    pythonReserves(name) !== hodosReserves(name);
  assert.ok(names.length > 5000);
  assert.deepEqual(names.filter(isDisputed), []);
});

// CPython upper-cases the dotless i to `I` and so reads `CONIN$`. Hodos
// ignores case as Unicode case folding does, which keeps the two apart.
await test("only CPython reserves dotless-i CONIN$", () => {
  assert.equal(pythonReserves("con\u0131n$"), true);
  assert.equal(hodosReserves("con\u0131n$"), false);
});
