import assert from "node:assert/strict";

/** What a function said about a text, such as `ReservedName`. */
export interface Answer {
  readonly reader: string;
  readonly answer: string;
}

/** Any failure of the main entry, with the fields that a failure can have. */
interface Failure {
  readonly code: string;
  readonly index?: number;
  readonly position?: number;
  readonly bytes?: number;
  readonly reason?: Failure;
}

type Safe<Data> =
  | { readonly success: true; readonly data: Data }
  | { readonly success: false; readonly error: Failure };

const emptyText = "";
const radix = 16;
const notAscii = /[^\x20-\x7e]/gu;
/**
 * One character and its repeats. A whole escape, such as `\n`, `\u0000` or
 * `\\`, is one character. The pattern matches every character in turn, so a
 * run cannot start inside an escape.
 */
const run = /(\\u\{[0-9a-f]+\}|\\u[0-9a-f]{4}|\\[^u]|[^\\])\1*/gu;
const shortestCount = 10;

/**
 * `InvalidName@1(ForbiddenCharacter@3)`, and `NameTooLong=300` for bytes. A
 * field that is not in `Failure` is written with its value. So the corpus
 * shows it when a failure starts to repeat the text that was refused.
 */
export const describeFailure = (failure: Failure): string => {
  const opening: Array<string> = [];
  const closing: Array<string> = [];
  for (let current: Failure | undefined = failure; current !== undefined;) {
    const { reason, ...fields }: Failure = current;
    const [head, extra] = failureFields(fields);
    opening.push(head);
    if (reason !== undefined) opening.push("(");
    closing.push(reason === undefined ? extra : ")" + extra);
    current = reason;
  }
  return opening.join(emptyText) + closing.reverse().join(emptyText);
};

/**
 * `ok` when the text comes back unchanged, `ok +/` when only a separator is
 * added, and otherwise `ok as` with the new text.
 */
export const describe =
  <Data>(text: string, write: (data: Data) => string) =>
  (result: Safe<Data>): string => {
    if (!result.success) return describeFailure(result.error);
    const written = write(result.data);
    if (written === text) return "ok";
    return written === text + "/" || written === text + "\\"
      ? "ok +" + written.slice(-1)
      : "ok as " + quote(written);
  };

/**
 * A text in quotation marks. A control character has the escape of JSON, such
 * as `\n` or `\u0000`, and any other character outside printable ASCII has one
 * such as `\u{1f600}`. Ten or more of one character in a row are counted, as in
 * `a{x255}`.
 */
export const quote = (text: string): string => {
  const count = (repeated: string, unit: string) => {
    const times = repeated.length / unit.length;
    return times < shortestCount ? repeated : `${unit}{x${String(times)}}`;
  };
  return JSON.stringify(text)
    .replace(notAscii, escapeCharacter)
    .replace(run, count);
};

const writeAnswer = ({ reader, answer }: Answer) => `${answer}: ${reader}`;

/** Leaves out each answer that is also in the second list. */
export const answersThatDiffer = (
  answers: ReadonlyArray<Answer>,
  expected: ReadonlyArray<Answer>,
): ReadonlyArray<Answer> => {
  const known = new Set(expected.map(writeAnswer));
  const isNew = (answer: Answer) => !known.has(writeAnswer(answer));
  return answers.filter(isNew);
};

/** The three functions for a name, which mostly give the same answer. */
const allNames = "posix.segment, win32.segment, url.segment";

/** The strict and the lenient reader, when they say the same of a text. */
const bothReaders =
  /\b(\w+)\.strict( [a-z]+ [a-z]+|), \1\.lenient\2(?![ \w])/gu;

/** One line, on which the functions with the same answer stand together. */
export const lineOf = (answers: ReadonlyArray<Answer>): string => {
  const readersByAnswer = new Map<string, ReadonlyArray<string>>();
  for (const { reader, answer } of answers) {
    const readers = readersByAnswer.get(answer) ?? [];
    readersByAnswer.set(answer, [...readers, reader]);
  }
  const write = ([answer, readers]: readonly [string, ReadonlyArray<string>]) =>
    `${answer}: ${readers.join(", ")}`;
  return [...readersByAnswer]
    .map(write)
    .join("; ")
    .replaceAll(allNames, "segment")
    .replaceAll(bothReaders, "$1$2");
};

/** Formats an error's code, position and byte count before any inner error. */
const failureFields = ({
  code,
  index,
  position,
  bytes,
  ...rest
}: Omit<Failure, "reason">): readonly [head: string, extra: string] => {
  const place = position ?? index;
  const at = place === undefined ? emptyText : "@" + String(place);
  const size = bytes === undefined ? emptyText : "=" + String(bytes);
  const hasBoth = position !== undefined && index !== undefined;
  const others = hasBoth ? { index, ...rest } : rest;
  return [code + at + size, quoteFields(others)];
};

/** The remaining fields as JSON, such as `{"text":".."}`. */
const quoteFields = (fields: object): string =>
  Object.keys(fields).length === 0
    ? emptyText
    : JSON.stringify(fields).replace(notAscii, escapeCharacter);

const escapeCharacter = (character: string): string => {
  const point = character.codePointAt(0);
  // The pattern passes one matched character, so it always has a code point.
  assert.ok(point !== undefined, "Cannot escape an empty character");
  return `\\u{${point.toString(radix)}}`;
};
