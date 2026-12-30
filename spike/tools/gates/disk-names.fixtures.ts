import * as fc from "fast-check";
import { posix, win32 } from "../../src/facade/index.ts";
import { sample } from "./property-seed.ts";

/** A file to create, below folders of its own. */
export interface Asked {
  readonly folders: ReadonlyArray<string>;
  readonly name: string;
  /** The function of Hodos that checks the name of the file. */
  readonly check: "segment" | "uploadSegment";
}

type Accepts = (name: string) => boolean;
const onPosix: Accepts = name => posix.safeSegment(name).success;
const onWindows: Accepts = name => win32.safeSegment(name).success;

/** The rule for names of the system that runs the test. */
export const accepts = process.platform === "win32" ? onWindows : onPosix;

/**
 * A name with U+0378, which Unicode has not assigned. The disk of macOS refuses
 * it. On macOS the generated cases exclude characters that Node's Unicode
 * tables mark as unassigned. This fixed case checks the refusal.
 */
export const unassigned = "n\u0378z";

/**
 * On macOS, whether each character of a text is assigned by the Unicode tables
 * of Node. The disk has tables of its own, which can be older.
 */
const canTryOnDisk: Accepts = text =>
  process.platform !== "darwin" || !/\p{Cn}/u.test(text);

const surrogateStart = 0xd800;
const surrogateCount = 0x800;
const lastPoint = 0x10_ffff - surrogateCount;
/** Skips the surrogates, which are halves of a character and no text. */
const characterAt = (index: number): string =>
  String.fromCodePoint(index < surrogateStart ? index : index + surrogateCount);

/** Ordinary parts of a name, such as `e` with a separate accent. */
const parts = Array.from("aZ09-_(' .\u00e9\u8acb\u{1f600}\u0131").concat(
  "e\u0301",
);

/**
 * Builds names that a rule accepts. A character that the rule refuses between
 * two letters becomes an `x`. The first letter `n` and the last letter `z` keep
 * the name from being a device, a dot name or a name that ends in a dot. The
 * pieces do not make the names that `uploadSegment` refuses for their form, so
 * the test can require that it takes them.
 */
const nameFrom = (
  piece: fc.Arbitrary<string>,
  isAccepted: Accepts,
): fc.Arbitrary<string> => {
  const isUsable = (text: string) =>
    isAccepted(`a${text}b`) && canTryOnDisk(text);
  const admit = (text: string) => (isUsable(text) ? text : "x");
  const build = (pieces: ReadonlyArray<string>) =>
    `n${pieces.map(admit).join("")}z`;
  return fc.array(piece, { maxLength: 20 }).map(build);
};

const anyCharacter = fc.integer({ min: 1, max: lastPoint }).map(characterAt);
const lowCharacter = fc.integer({ min: 1, max: 0x2fff }).map(characterAt);
const ordinary = fc.constantFrom(...parts);

/** Names with characters of all Unicode. An `x` stands for each refused one. */
export const segmentNames = nameFrom(
  fc.oneof(ordinary, lowCharacter, anyCharacter),
  accepts,
);
const letterThen = (piece: string): string => piece + "m";
/** Names for `uploadSegment`. A letter follows each piece. */
export const uploadNames = nameFrom(ordinary.map(letterThen), onWindows);

const askedFrom = (
  name: fc.Arbitrary<string>,
  check: Asked["check"],
): fc.Arbitrary<Asked> =>
  fc.record({
    folders: fc.array(segmentNames, { maxLength: 3 }),
    name,
    check: fc.constant(check),
  });

const limit = 255;
/** Names at the limit of 255 bytes, in units of one, two, three and four. */
export const longest = [
  "a".repeat(limit),
  "\u00e9".repeat(127) + "a",
  "\u8acb".repeat(85),
  "\u{1f600}".repeat(63) + "abc",
];

/** Names that Windows drops the end of, or takes for a device. */
export const posixOnly = ["a.", "a ", "a. .", "NUL", "nul.txt", "COM1.log"];

/** Names close to a rule that both systems accept. */
const nearRules = [
  unassigned,
  ".temp",
  " lead",
  "-rf",
  "COM0",
  "COM10",
  "conx.txt",
  "NULL",
  "GIT~1",
  "LONGFI~1.TXT",
  "%2e%2e",
  "..a",
];

const inFolder = (name: string): Asked => ({
  folders: [],
  name,
  check: "segment",
});
/** Fixed names, and a folder and a file that both have the longest name. */
const fixed: ReadonlyArray<Asked> = [
  ...[...longest, ...nearRules, ...posixOnly.filter(accepts)].map(inFolder),
  ...longest.map(name => ({ ...inFolder(name), folders: [name] })),
];

/** Generated and fixed files. The seed decides the generated ones. */
export const askedFiles: ReadonlyArray<Asked> = [
  ...fixed,
  ...(await fc.sample(askedFrom(segmentNames, "segment"), sample)),
  ...(await fc.sample(askedFrom(uploadNames, "uploadSegment"), sample)),
];

/** Different names that some systems store as one: letter case and accents. */
export const twins = [
  { kind: "case", first: "Report.txt", second: "report.TXT" },
  { kind: "accent", first: "caf\u00e9.txt", second: "cafe\u0301.txt" },
] as const;
