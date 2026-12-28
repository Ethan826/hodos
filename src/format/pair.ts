import type { Codec, Conversion } from "../domain/conversion.ts";
import { joined } from "../domain/combined-conversions.ts";
import { flow, pipe } from "../domain/flow.ts";
import { findFirstIndex, pairItems } from "../domain/list.ts";
import type { Option } from "../domain/option.ts";
import {
  flatMap as flatMapOption,
  fromNullishOr,
  isSome,
  map as mapOption,
} from "../domain/option.ts";
import type { Result } from "../domain/result.ts";
import { filterOrFail, flatMap, fromOption, map } from "../domain/result.ts";
import { emptyText } from "./render.ts";

/** Two texts, before they become one or after they are taken apart. */
type Texts = readonly [first: string, second: string];

/** Two values of any kind. */
type Both = readonly [first: unknown, second: unknown];

const comma = ",";
const quote = '"';

/** A quote inside a quoted text is written twice. */
const quotedQuote = quote + quote;

/** Commas, double quotes, carriage returns and line feeds require quotes. */
const needsQuotes = /[,"\r\n]/u;

/** The quotes at both ends of a quoted text. */
const outerQuotes = /^"|"$/gu;

/** Splitting at quotes alternates between outside and inside pieces. */
const piecesPerQuotePair = 2;

const expectedText = "two values with a comma between them";
const expectedValue = "a pair of values";

/**
 * Two values in one text, such as `1,5` for `[1, 5]`. It is one line of a CSV
 * file: a value whose text holds a comma, a quote or a line break stands
 * between quotes, and a quote inside is written twice. So `["a,b", "c"]` is
 * written `"a,b",c`, and two different pairs never have the same text.
 *
 * A path and a query get the same text. In both, Hodos writes the comma as
 * `%2C`, as in `/1%2C5` and `?range=1%2C5`, and only the lenient reader takes
 * a plain comma. A pair can be an item of a `list`, or one half of another
 * pair, whose quotes are then doubled once more.
 */
export const pair = <A, B>(
  first: Conversion<A>,
  second: Conversion<B>,
): Conversion<readonly [A, B]> => joined(first, second, pairCodec);

/**
 * Reads and writes both halves. Its `choices` try each choice of a half beside
 * an empty text, for the check of a path.
 */
const pairCodec = (first: Codec, second: Codec): Codec => {
  // Joining adds only commas and quotes. A slash, backslash, ASCII control
  // or lone surrogate in either half still makes the pair invalid in a path.
  // An empty text or a dot segment can appear in a pair because of its comma.
  const withFirst = (choice: string) => joinTexts([choice, emptyText]);
  const withSecond = (choice: string) => joinTexts([emptyText, choice]);
  const readBoth = ([left, right]: Texts) =>
    both(first.read(left), second.read(right));
  const writeBoth = ([left, right]: Both) =>
    both(first.write(left), second.write(right));
  const write = (value: unknown) =>
    pipe(
      pairItems(value),
      fromOption(pairExpected),
      flatMap(writeBoth),
      map(joinTexts),
    );
  return {
    read: flow(splitText, flatMap(readBoth)),
    write,
    choices: [
      ...first.choices.map(withFirst),
      ...second.choices.map(withSecond),
    ],
    equals: comparePairs(first, second),
  };
};

/** Both values, or the fault of the first bad one. */
const both = <A, B>(
  first: Result<A, string>,
  second: Result<B, string>,
): Result<readonly [A, B], string> => {
  const withFirst = (left: A) => {
    const toPair = (right: B): readonly [A, B] => [left, right];
    return pipe(second, map(toPair));
  };
  return pipe(first, flatMap(withFirst));
};

const pairExpected = (): string => expectedValue;

/** Two pairs are equal when each conversion agrees about its own values. */
const comparePairs = (first: Codec, second: Codec) => {
  const isSameBoth = ([left, right]: Both, [other, another]: Both) =>
    first.equals(left, other) && second.equals(right, another);
  return (self: unknown, that: unknown): boolean => {
    const left = pairItems(self);
    const right = pairItems(that);
    return isSome(left) && isSome(right) && isSameBoth(left.value, right.value);
  };
};

const joinTexts = (texts: Texts): string => texts.map(toField).join(comma);

/** Quotes a CSV field only when needed and doubles the quotes inside it. */
const toField = (text: string): string =>
  needsQuotes.test(text)
    ? quote + text.replaceAll(quote, quotedQuote) + quote
    : text;

/** Undoes `toField`. A badly quoted field gives some other text. */
const fromField = (field: string): string =>
  field.replace(outerQuotes, emptyText).replaceAll(quotedQuote, quote);

/**
 * Takes the two texts apart at the first comma outside quotes, and joins
 * them again. The result must be the text that came in, so `"a",b` is
 * refused, because its quotes are not needed. The same check refuses a text
 * with a second comma outside quotes.
 */
const splitText = (text: string): Result<Texts, string> => {
  const isSame = (texts: Texts) => joinTexts(texts) === text;
  return pipe(
    divide(text.split(quote)),
    fromOption(textExpected),
    filterOrFail(isSame, textExpected),
  );
};

const textExpected = (): string => expectedText;

/** The two fields around the first comma outside quotes, if there is one. */
const divide = (pieces: ReadonlyArray<string>): Option<Texts> => {
  const around = (place: number): Option<Texts> => {
    const split = (piece: string): Texts => {
      const separator = piece.indexOf(comma);
      const before = piece.slice(0, separator);
      const after = piece.slice(separator + 1);
      const first = [...pieces.slice(0, place), before].join(quote);
      const second = [after, ...pieces.slice(place + 1)].join(quote);
      return [fromField(first), fromField(second)];
    };
    return pipe(pieces[place], fromNullishOr, mapOption(split));
  };
  return pipe(pieces, findFirstIndex(hasOutsideComma), flatMapOption(around));
};

/**
 * Whether a piece between two quote signs has a comma that divides the pair.
 * Splitting `"a,b",c` at the quote signs gives an empty piece, `a,b` and
 * `,c`. The pieces at even places are outside the quotes.
 */
const hasOutsideComma = (piece: string, index: number): boolean =>
  index % piecesPerQuotePair === 0 && piece.includes(comma);
