import type { Codec, Conversion } from "../domain/conversion.ts";
import { joined } from "../domain/combined-conversions.ts";
import { pipe } from "../domain/flow.ts";
import { hasOnlyItems } from "../domain/holes.ts";
import { isList, isPair } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import { fail, flatMap, map, succeed } from "../domain/result.ts";
import { emptyText } from "./render.ts";

/** Two texts, before they become one or after they are taken apart. */
type Texts = readonly [first: string, second: string];

/** Two values of any kind. */
type Both = readonly [first: unknown, second: unknown];

const comma = ",";
const quote = '"';

/** A quote inside a quoted text is written twice. */
const quotedQuote = quote + quote;

/** What a text cannot hold unless it stands between quotes. */
const needsQuotes = /[,"\r\n]/u;

/** The quotes at both ends of a quoted text. */
const outerQuotes = /^"|"$/gu;

/** The pieces of a text between quote signs are outside, inside and so on. */
const insideAndOutside = 2;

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

const pairCodec = (first: Codec, second: Codec): Codec => {
  const isSameBoth = ([left, right]: Both, [other, another]: Both) =>
    first.equals(left, other) && second.equals(right, another);
  const equals = (self: unknown, that: unknown) =>
    isPairOfValues(self) && isPairOfValues(that) && isSameBoth(self, that);
  const readBoth = ([left, right]: Texts) =>
    both(first.read(left), second.read(right));
  const writeBoth = ([left, right]: Both) =>
    both(first.write(left), second.write(right));
  // A path refuses the same characters in a pair as in its halves, so each
  // choice is tried beside an empty text.
  const withFirst = (choice: string) => joinTexts([choice, emptyText]);
  const withSecond = (choice: string) => joinTexts([emptyText, choice]);
  return {
    read: text => pipe(splitText(text), flatMap(readBoth)),
    write: value =>
      isPairOfValues(value)
        ? pipe(writeBoth(value), map(joinTexts))
        : fail(expectedValue),
    choices: [
      ...first.choices.map(withFirst),
      ...second.choices.map(withSecond),
    ],
    equals,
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

/**
 * Whether a value is an array of two items. One with a hole or a named
 * property is refused, as in a list.
 */
const isPairOfValues = (value: unknown): value is Both =>
  isList(value) && isPair(value) && hasOnlyItems(value);

const joinTexts = (texts: Texts): string => texts.map(toField).join(comma);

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
 * with no comma outside quotes, and one with a second comma.
 */
const splitText = (text: string): Result<Texts, string> => {
  const pieces = text.split(quote);
  const place = pieces.findIndex(hasOutsideComma);
  const [before = emptyText, ...after] = (pieces[place] ?? emptyText).split(
    comma,
  );
  const first = [...pieces.slice(0, place), before].join(quote);
  const second = [after.join(comma), ...pieces.slice(place + 1)].join(quote);
  const texts: Texts = [fromField(first), fromField(second)];
  return joinTexts(texts) === text ? succeed(texts) : fail(expectedText);
};

/**
 * Whether a piece between two quote signs has a comma that divides the pair.
 * Splitting `"a,b",c` at the quote signs gives an empty piece, `a,b` and
 * `,c`. The pieces at even places are outside the quotes.
 */
const hasOutsideComma = (piece: string, index: number): boolean =>
  index % insideAndOutside === 0 && piece.includes(comma);
