import type { InvalidPath, InvalidSegment } from "./coded-failure.ts";

// Sentences about a name or a path, for `describeFailure` of the routes.

/**
 * A quote, a backslash, a control character such as a new line, a sign that no
 * font draws, such as one that turns the direction of a text, a separator of
 * lines or paragraphs, and half of a surrogate pair.
 */
const unsafe = /["\\\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Surrogate}]/gu;

/** Escapes are written with hexadecimal digits. */
const hexadecimal = 16;

/**
 * Puts a name between quotes. Characters that could end the quotes, start a new
 * line of a log or change the direction of the text become escapes, so a new
 * line is written `\u{a}`.
 */
export const quoted = (name: string): string =>
  `"${name.replaceAll(unsafe, escapeCharacter)}"`;

/** Says what is wrong with a name of a path. */
export const sayName = (reason: InvalidSegment<"url">): string => {
  switch (reason.code) {
    case "NotText":
      return "It is not a text.";
    case "EmptySegment":
      return "It is empty.";
    case "DotSegment":
      return (
        `It is ${quoted(reason.text)}, which stands for a place and not for `
        + "a name."
      );
    case "UnpairedSurrogate":
      return (
        "It has half of a surrogate pair at index " + `${String(reason.index)}.`
      );
    case "ForbiddenCharacter":
      return (
        "It has a character that is not allowed at index "
        + `${String(reason.index)}.`
      );
  }
};

/**
 * Says which of several things is meant, such as "Name 2" for position 1. A
 * person counts from 1, and a position counts from 0.
 */
export const numbered = (noun: string, position: number): string =>
  `${noun} ${String(position + 1)}`;

/** Says which name of a list is meant. */
export const nameAt = (position: number): string => numbered("Name", position);

/** Says what is wrong with the path of a URL. */
export const sayPath = (reason: InvalidPath<"url">): string => {
  switch (reason.code) {
    case "NotText":
      return "It is not a text.";
    case "InvalidRoot":
      return "It does not start with exactly one slash.";
    case "WrongAnchor":
      return "It does not start with a slash.";
    case "WrongEndpoint":
      return "It has another end.";
    case "InvalidEncoding":
      return (
        nameAt(reason.position)
        + " has a broken escape or a character that has to be escaped."
      );
    case "InvalidName":
      return `${nameAt(reason.position)} is refused. ${sayName(reason.reason)}`;
  }
};

/** The pattern always supplies one character. Empty text needs no escape. */
const escapeCharacter = (character: string): string => {
  const point = character.codePointAt(0);
  return point === undefined
    ? character
    : `\\u{${point.toString(hexadecimal)}}`;
};
