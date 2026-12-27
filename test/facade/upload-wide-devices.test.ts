import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, url, win32 } from "../../src/facade/index.ts";

// The Unicode normalization NFKC writes a fullwidth letter as the ordinary one,
// so a program that normalizes a checked name can get the name of a device.

const lastCodePoint = 0x10_ffff;
const isSurrogate = (point: number) => point >= 0xd800 && point <= 0xdfff;

/** The characters that NFKC writes as another one, by what it writes. */
const spellings = new Map<string, ReadonlyArray<string>>();
for (let point = 0x80; point <= lastCodePoint; point += 1) {
  if (isSurrogate(point)) continue;
  const character = String.fromCodePoint(point);
  const normalized = character.normalize("NFKC");
  // NFKC keeps the dotless i. `docs/windows-names.md` has the trial in which
  // Windows took it for an ordinary letter.
  if (/^[A-Za-z0-9$]$/u.test(normalized)) {
    const written = normalized.toUpperCase();
    spellings.set(written, [...(spellings.get(written) ?? []), character]);
  }
}

const devices = ["CON", "PRN", "AUX", "NUL", "COM1", "LPT9", "CONIN$"];
const lookAlike = { success: false, error: { code: "LookAlikeName" } };

/** The spellings made by replacing one character of a device name. */
const alternateSpellings = (device: string): ReadonlyArray<string> => {
  const replacementsAt = (letter: string, index: number) => {
    const replaceLetter = (spelling: string) =>
      device.slice(0, index) + spelling + device.slice(index + 1);
    return (spellings.get(letter) ?? []).map(replaceLetter);
  };
  return Array.from(device).flatMap(replacementsAt);
};

const respelled = devices.flatMap(alternateSpellings);

await test("device names with one compatibility character are refused", () => {
  assert.ok(respelled.length > 300, String(respelled.length));
  const withEndings = (name: string) => [
    name,
    name + ".txt",
    name + ".tar.gz",
    name + " .txt",
  ];
  const isAccepted = (name: string) => posix.safeUploadSegment(name).success;
  const accepted = respelled.flatMap(withEndings).filter(isAccepted);
  assert.deepEqual(accepted, []);
});

await test("device names revealed by NFKC give LookAlikeName", () => {
  const names = [
    "\uff2e\uff35\uff2c",
    "\uff2e\uff35\uff2c.txt",
    "\uff4e\uff55\uff4c.txt",
    "NUL\uff0etxt",
    "\uff23\uff2f\uff2d\uff11.log",
    "COM\u2460.log",
  ];
  for (const name of names) {
    for (const target of [posix, win32, url]) {
      assert.deepEqual(target.safeUploadSegment(name), lookAlike, name);
    }
  }
});

await test("a name that 1.1.1 refused keeps its failure", () => {
  const wide = "\uff2e\uff35\uff2c";
  const older = [
    [wide + ".\u200f", { code: "DirectionMark", index: 4 }],
    [wide + ".\u2044", { code: "LookAlike", index: 4 }],
    [wide + ".%2f", { code: "EscapedCharacter", index: 4 }],
    [wide + ".a   b", { code: "WhiteSpace", index: 5 }],
    [wide + ".\u00b4", { code: "LookAlike", index: 4 }],
  ] as const;
  for (const [name, error] of older) {
    const answer = posix.safeUploadSegment(name);
    assert.deepEqual(answer, { success: false, error }, JSON.stringify(name));
  }
});

await test("names that only resemble a device name pass", () => {
  const names = [
    "c\u00f2n.txt",
    "CON\u0131N$",
    "CON\u0131N$.txt",
    "n\u00f9l.txt",
    "\uff23\uff2f\uff2d\uff10.txt",
    "\uff23\uff2f\uff2e\uff34\uff25\uff38\uff34.txt",
    "\uff2e\uff35\uff2c\uff2c.txt",
    "a \uff2e\uff35\uff2c.txt",
    "\uff33\uff30\uff25\uff23.pdf",
  ];
  for (const name of names) {
    assert.ok(posix.safeUploadSegment(name).success, name);
  }
});

await test("win32.segment accepts fullwidth device names", () => {
  assert.ok(win32.safeSegment("\uff2e\uff35\uff2c.txt").success);
});
