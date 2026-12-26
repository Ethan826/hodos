import { pipe } from "../domain/flow.ts";
import type { Option } from "../domain/option.ts";
import { fromNullishOr, map } from "../domain/option.ts";
import type { InvalidUploadSegment } from "./invalid-upload.ts";
import { invisibleCharacter } from "./invalid-upload.ts";

/**
 * These characters usually have no visible shape. For example, U+200C
 * can hide a difference in the spelling of .git. The exceptions below
 * preserve spelling within certain scripts and emoji sequences.
 * @see https://www.unicode.org/reports/tr39/
 * @see https://www.unicode.org/reports/tr31/
 */
const ignorable = /\p{Default_Ignorable_Code_Point}/gu;

const joiner = "\u200d";
const nonJoiner = "\u200c";
const emojiStyle = "\ufe0f";
const emojiBeforeJoiner =
  /\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})?$/u;
const emojiBeforeStyle = /\p{Extended_Pictographic}$/u;
const emojiAfterJoiner = /^\p{Extended_Pictographic}/u;
const keycapBeforeStyle = /[0-9#]$/u;
const keycap = "\u20e3";

/** Script_Extensions includes marks shared by letters of these scripts. */
const joiningScriptCharacter =
  "[\\p{Script_Extensions=Arabic}"
  + "\\p{Script_Extensions=Syriac}\\p{Script_Extensions=Nko}"
  + "\\p{Script_Extensions=Mongolian}\\p{Script_Extensions=Devanagari}"
  + "\\p{Script_Extensions=Bengali}\\p{Script_Extensions=Gurmukhi}"
  + "\\p{Script_Extensions=Gujarati}\\p{Script_Extensions=Oriya}"
  + "\\p{Script_Extensions=Tamil}\\p{Script_Extensions=Telugu}"
  + "\\p{Script_Extensions=Kannada}\\p{Script_Extensions=Malayalam}"
  + "\\p{Script_Extensions=Sinhala}]";

/**
 * The end of the text is written `(?![^])`, which means that no character
 * follows. On Node 26.6.0 and 26.7.0, a class before `$` does not match a
 * final character of two UTF-16 units, such as U+1EE00, so the usual `$`
 * refused a joiner after such a letter. Node 24 and Bun match it.
 * The emoji patterns above end in a property escape and `$`, with no class
 * around it, which Node 26 matches. `[0-9#]` has characters of one unit only.
 * The regression test is `test/facade/upload-astral-joiner.test.ts`.
 */
const scriptBeforeJoiner = /* @__PURE__ */ new RegExp(
  joiningScriptCharacter + "(?![^])",
  "u",
);
const scriptAfterJoiner = /* @__PURE__ */ new RegExp(
  "^" + joiningScriptCharacter,
  "u",
);

/** Finds the first invisible character outside the script and emoji uses. */
export const refuseInvisible = (text: string): Option<InvalidUploadSegment> => {
  const isRefused = ({ 0: character, index }: RegExpExecArray) => {
    const before = text.slice(0, index);
    const after = text.slice(index + character.length);
    return !permitsInvisible(character, before, after);
  };
  const fault = ({ index }: RegExpExecArray) => invisibleCharacter(index);
  return pipe(
    Array.from(text.matchAll(ignorable)).find(isRefused),
    fromNullishOr,
    map(fault),
  );
};

/**
 * A script joiner is permitted between two characters from the listed
 * scripts, such as U+200C between Persian letters or U+200D inside a Hindi
 * word. A joiner at either edge of the name has no such pair.
 */
const joinsScript = (before: string, after: string): boolean =>
  scriptBeforeJoiner.test(before) && scriptAfterJoiner.test(after);

/**
 * Keep U+200D between pictographs, allowing a skin color or U+FE0F after
 * the first. Keep U+FE0F after a pictograph or between a digit or # and
 * the keycap mark. Invisible flag tag letters and Japanese variant
 * selectors are outside these exceptions.
 * @see https://www.unicode.org/reports/tr51/
 */
const joinsEmoji = (before: string, after: string): boolean =>
  emojiBeforeJoiner.test(before) && emojiAfterJoiner.test(after);

const stylesEmoji = (before: string, after: string): boolean =>
  emojiBeforeStyle.test(before)
  || (keycapBeforeStyle.test(before) && after.startsWith(keycap));

const permitsInvisible = (
  character: string,
  before: string,
  after: string,
): boolean => {
  if (character === emojiStyle) return stylesEmoji(before, after);
  if (character === joiner && joinsEmoji(before, after)) return true;
  const scriptJoiner = character === joiner || character === nonJoiner;
  return scriptJoiner && joinsScript(before, after);
};
