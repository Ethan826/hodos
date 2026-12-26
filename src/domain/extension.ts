import { pipe } from "./flow.ts";
import type { ForbiddenCharacter } from "./invalid-segment.ts";
import { forbiddenCharacter } from "./invalid-segment.ts";
import type { Result } from "./result.ts";
import { fail, flip, fromOption, succeed } from "./result.ts";
import { refuseMatch } from "./segment-rules.ts";
import type { TaggedUnion } from "./tagged.ts";
import type { NotText } from "./text.ts";
import { isText, notText } from "./text.ts";

/** One or more ASCII letters and digits, with the original case. */
export interface Extension {
  readonly [contents]: string;
}

/** Why a text does not give an extension. */
export type InvalidExtension =
  NotText | TaggedUnion<{ EmptyExtension: object }> | ForbiddenCharacter;

/** The input is not an extension that `readExtension` admitted. */
export type NotAnExtension = TaggedUnion<{ NotAnExtension: object }>;

/** The private key of an admitted extension. */
const contents: unique symbol = Symbol("hodos/Extension");

/** One character outside the ASCII letters and digits. */
const outsideAlphabet = /[^A-Za-z0-9]/u;

/** Reports the first character outside the extension alphabet. */
const forbidden = /* @__PURE__ */ refuseMatch(
  outsideAlphabet,
  forbiddenCharacter,
);

/** Checks for a primitive string of ASCII letters and digits and keeps it. */
export const readExtension = (
  text: string,
): Result<Extension, InvalidExtension> =>
  isText(text) ? admitText(text) : fail(notText());

/** Keeps an input that holds the private key of an extension. */
export const checkExtension = (
  input: Extension,
): Result<Extension, NotAnExtension> =>
  isExtension(input) ? succeed(input) : fail({ _tag: "NotAnExtension" });

/** The original letters and digits of an admitted extension. */
export const extensionText = ({ [contents]: text }: Extension): string => text;

/** Whether an unknown value holds the private key of an extension. */
const isExtension = (input: unknown): input is Extension =>
  typeof input === "object" && input !== null && contents in input;

/** Refuses the empty text before its characters are checked. */
const admitText = (text: string): Result<Extension, InvalidExtension> =>
  hasText(text) ? admitCharacters(text) : fail({ _tag: "EmptyExtension" });

/** Whether there is at least one UTF-16 unit. */
const hasText = (text: string): boolean => text.length > 0;

/** Seals a nonempty extension when there is no forbidden character. */
const admitCharacters = (
  text: string,
): Result<Extension, ForbiddenCharacter> => {
  const seal = (): Extension => Object.freeze({ [contents]: text });
  return pipe(text, forbidden, fromOption(seal), flip);
};
