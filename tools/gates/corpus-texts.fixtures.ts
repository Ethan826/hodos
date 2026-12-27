import assert from "node:assert/strict";
import { attacks } from "../../test/facade/attacks.ts";
import { conversions } from "../../test/facade/code-pages.fixtures.ts";
import { ordinaryNames } from "../../test/facade/upload-ordinary-names.ts";
import { uploadExamples } from "../../test/facade/upload-segment-examples.ts";

/** Texts that the corpus writes as code points in a frame, such as `a{}b`. */
export interface Sweep {
  readonly frame: string;
  readonly points: ReadonlyArray<number>;
}

const pointsFrom = (
  first: number,
  last: number,
  step = 1,
): ReadonlyArray<number> => {
  const pointAt = (_: unknown, index: number) => first + index * step;
  const length = Math.floor((last - first) / step) + 1;
  return Array.from({ length }, pointAt);
};

const pointOf = (character: string): number => {
  const point = character.codePointAt(0);
  assert.ok(point !== undefined, "Empty code page character");
  return point;
};
const byValue = (left: number, right: number) => left - right;
const inOrder = (points: ReadonlyArray<number>): ReadonlyArray<number> =>
  [...new Set(points)].sort(byValue);

/** Samples of scripts, name-rule boundaries, and look-alike characters. */
const notable = [
  0x2b0, 0x2ca, 0x300, 0x301, 0x30c, 0x320, 0x331, 0x34f, 0x589, 0x5d0, 0x600,
  0x605, 0x606, 0x61b, 0x61c, 0x61d, 0x627, 0x640, 0x66a, 0x66c, 0x6dd, 0x70f,
  0x710, 0x7ca, 0x88f, 0x890, 0x891, 0x8e2, 0x915, 0x94d, 0xe01, 0x115f, 0x1160,
  0x1161, 0x1680, 0x17b4, 0x17b5, 0x180b, 0x180e, 0x180f, 0x1820, 0x1b44,
  0x1ffd, 0x2800, 0x2a74, 0x3000, 0x3042, 0x3105, 0x3164, 0x4f8b, 0xa9c0,
  0xac00, 0xd7ff, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0xe000, 0xf03a, 0xf8ff,
  0xfdcf, 0xfdd0, 0xfdef, 0xfe00, 0xfe0e, 0xfe0f, 0xfe13, 0xfe30, 0xfe52,
  0xfe55, 0xfe58, 0xfe63, 0xfe68, 0xfe6a, 0xfeff, 0xff05, 0xff0d, 0xff0e,
  0xff0f, 0xff1a, 0xff1f, 0xff21, 0xff33, 0xff3c, 0xff5c, 0xff61, 0xffa0,
  0xffe5, 0xffe6, 0xfff0, 0xfff9, 0xfffb, 0xfffc, 0xfffd, 0xfffe, 0xffff,
  0x110bd, 0x110cd, 0x13430, 0x1343f, 0x1bca0, 0x1d173, 0x1d400, 0x1e900,
  0x1ee00, 0x1f1e6, 0x1f3fb, 0x1f3ff, 0x20000, 0x323b0, 0xe0001, 0xe0020,
  0xe007f, 0xe0100, 0xe01ef, 0xe0fff, 0xf0000, 0xffffd, 0x10ffff,
];
const pointOfConversion = ({ character }: { character: string }) =>
  pointOf(character);
const convertedPoints = conversions.map(pointOfConversion);
const characters = inOrder([
  ...pointsFrom(0, 0xff),
  ...pointsFrom(0x2000, 0x206f),
  ...notable,
  ...convertedPoints,
]);

/** Samples from blocks with emoji whose properties can vary by version. */
const symbols = inOrder([
  ...pointsFrom(0x2190, 0x2bff, 24),
  ...pointsFrom(0x2600, 0x27bf, 8),
  ...pointsFrom(0x1f000, 0x1faff, 16),
  ...notable,
]);

const sweepOver =
  (points: ReadonlyArray<number>) =>
  (frame: string): Sweep => ({ frame, points });

/** Characters in each name position, in paths, and after the prefix `COM`. */
export const sweeps: ReadonlyArray<Sweep> = [
  ...["{}", "a{}b", "{}a", "a{}"].map(sweepOver(characters)),
  ...["COM{}", "/a{}b", "C{}\\b"].map(sweepOver(pointsFrom(0, 0xbf))),
];

/**
 * A character before and after the invisible characters that `uploadSegment`
 * accepts beside some emoji and letters. The Unicode version of the runtime
 * says which, so each version has a file with its own answers.
 */
export const unicodeSweeps: ReadonlyArray<Sweep> = [
  "{}\ufe0f",
  "\u2764\u200d{}",
  "{}\u200d\u2764",
  "{}\u200d\u0915",
].map(sweepOver(symbols));

interface HasText {
  readonly text: string;
}
const textOf = ({ text }: HasText) => text;
const textsOf = ({ attacks: rows }: { attacks: ReadonlyArray<HasText> }) =>
  rows.map(textOf);
const attackNames = attacks.names.flatMap(textsOf);
const attackPaths = [
  ...attacks.posix,
  ...attacks.win32,
  ...attacks.url,
].flatMap(textsOf);
const nameIn = ([, text]: readonly [string, string, unknown]) => text;
const names = [...ordinaryNames, ...uploadExamples].map(nameIn);

const pieces = ["a", ".", "..", "/", "\\", "%2F", "C:"];
const extend = (start: string) => {
  const add = (piece: string) => start + piece;
  return pieces.map(add);
};
const pairs = pieces.flatMap(extend);
const triples = pairs.flatMap(extend);

/** Names, attacks and short paths, which the corpus writes in full. */
export const texts: ReadonlyArray<string> = [
  ...new Set([
    "",
    ...names,
    ...attackNames,
    ...attackPaths,
    ...pairs,
    ...triples,
  ]),
];
