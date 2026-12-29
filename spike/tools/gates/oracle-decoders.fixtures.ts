import assert from "node:assert/strict";
import { isUtf8 } from "node:buffer";

/** The text of some bytes, or `undefined` when a decoder refuses them. */
type Decode = (bytes: ReadonlyArray<number>) => string | undefined;

const utf8 = new TextDecoder("utf-8", { ignoreBOM: true });
const encoder = new TextEncoder();
const emptyText = "";
const radix = 16;
const continuationBits = 6;
const continuationMask = 0x3f;
const lastCodePoint = 0x10_ffff;

/** The UTF-8 decoder of the runtime, which writes U+FFFD for wrong bytes. */
const decodeWithReplacement: Decode = bytes =>
  utf8.decode(Uint8Array.from(bytes));

/** The same decoder, for bytes that Node's own check calls UTF-8. */
export const decodeStrictly: Decode = bytes =>
  isUtf8(Uint8Array.from(bytes)) ? decodeWithReplacement(bytes) : undefined;

/** Lead-byte ranges, including the old five- and six-byte UTF-8 forms. */
const announcedLengths: ReadonlyArray<
  readonly [first: number, last: number, length: number, mask: number]
> = [
  [0xc0, 0xdf, 2, 0x1f],
  [0xe0, 0xef, 3, 0x0f],
  [0xf0, 0xf7, 4, 0x07],
  [0xf8, 0xfb, 5, 0x03],
  [0xfc, 0xfd, 6, 0x01],
];
const isContinuation = (byte: number) => byte >= 0x80 && byte <= 0xbf;
const addSixBits = (sum: number, byte: number) =>
  sum * 2 ** continuationBits + (byte & continuationMask);

/** The first character of the bytes and how many bytes it has. */
const readCharacter = (
  bytes: ReadonlyArray<number>,
  start: number,
): readonly [text: string, length: number] => {
  const first = bytes[start];
  assert.ok(first !== undefined, "No byte at " + String(start));
  const beginsWith = ([least, most]: (typeof announcedLengths)[number]) =>
    first >= least && first <= most;
  const announced = announcedLengths.find(beginsWith);
  if (announced === undefined) return [String.fromCharCode(first), 1];
  const [, , length, mask] = announced;
  const rest = bytes.slice(start + 1, start + length);
  if (rest.length < length - 1 || !rest.every(isContinuation)) {
    return ["\ufffd", 1];
  }
  const point = rest.reduce(addSixBits, first & mask);
  return [
    point > lastCodePoint ? "\ufffd" : String.fromCodePoint(point),
    length,
  ];
};

/**
 * A careless decoder. It never asks whether a character needed so many bytes,
 * so it reads the bytes C0 AF as a slash. RFC 3629 warns of such decoders.
 * @see https://www.rfc-editor.org/rfc/rfc3629#section-10
 */
const decodeCarelessly: Decode = bytes => {
  let text = emptyText;
  for (let index = 0; index < bytes.length;) {
    const [character, length] = readCharacter(bytes, index);
    text += character;
    index += length;
  }
  return text;
};

const escape = /%([0-9a-f]{2})/giu;

/** Reads `%XX` as one byte and encodes the rest of the text as UTF-8. */
export const bytesOf = (text: string): ReadonlyArray<number> => {
  const pieces = text.split(escape);
  const bytesOfPiece = (piece: string, index: number) =>
    index % 2 === 0 ? [...encoder.encode(piece)] : [parseInt(piece, radix)];
  return pieces.flatMap(bytesOfPiece);
};

const mostDecodings = 4;

/** Each text that a program can get by decoding once, twice and so on. */
export const decodingsOf = (text: string): ReadonlyArray<string> => {
  const decodeAll = (decode: Decode) => {
    const texts: Array<string> = [];
    let current: string | undefined = text;
    for (let round = 0; round < mostDecodings; round += 1) {
      current = current === undefined ? current : decode(bytesOf(current));
      if (current !== undefined) texts.push(current);
    }
    return texts;
  };
  return [decodeStrictly, decodeWithReplacement, decodeCarelessly].flatMap(
    decodeAll,
  );
};

/** One byte as an escape, such as `%2F`. */
export const escapeOf = (byte: number): string =>
  "%" + byte.toString(radix).toUpperCase().padStart(2, "0");

const bytesFrom = (first: number, last: number): ReadonlyArray<number> => {
  const byteAt = (_: unknown, offset: number) => first + offset;
  return Array.from({ length: last - first + 1 }, byteAt);
};

/** The bytes at both ends of the range that may follow a first byte. */
const edges = [0x7f, 0x80, 0xaf, 0xbf, 0xc0];

type Sequences = ReadonlyArray<ReadonlyArray<number>>;

/** Puts each of some bytes after each of some sequences. */
const extendWith =
  (bytes: ReadonlyArray<number>) =>
  (sequences: Sequences): Sequences => {
    const extend = (sequence: ReadonlyArray<number>) => {
      const add = (byte: number) => [...sequence, byte];
      return bytes.map(add);
    };
    return sequences.flatMap(extend);
  };

const everyByte = bytesFrom(0, 0xff);
const addEvery = extendWith(everyByte);
const addEdge = extendWith(edges);
const asSequence = (byte: number) => [byte];
const single = everyByte.map(asSequence);
const pairs = addEvery(single);
const announcesThree = ([first = 0]: ReadonlyArray<number>) => first >= 0xe0;
const announcesFour = ([first = 0]: ReadonlyArray<number>) => first >= 0xf0;
const triples = addEdge(pairs.filter(announcesThree));

/** The rest of a sequence of five or six bytes, but for the last byte. */
const addPadding = (sequence: ReadonlyArray<number>) => {
  const [first = 0] = sequence;
  return [...sequence, 0x80, 0x80, ...(first >= 0xfc ? [0x80] : [])];
};
const announcesFive = ([first = 0]: ReadonlyArray<number>) =>
  first >= 0xf8 && first <= 0xfd;

/**
 * Every sequence of one or two bytes. Longer ones start with every byte that
 * announces more than two, have every second byte, and end in the edges.
 */
export const byteSequences: Sequences = [
  ...single,
  ...pairs,
  ...triples,
  ...addEdge(triples.filter(announcesFour)),
  ...addEdge(pairs.filter(announcesFive).map(addPadding)),
];
