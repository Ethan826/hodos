import { apply, pipe } from "../domain/flow.ts";
import { forbiddenCharacter } from "../domain/invalid-segment.ts";
import type { InvalidUploadSegment } from "./invalid-upload-segment.ts";
import {
  directionMark,
  escapedCharacter,
  invisibleCharacter,
  leadingCharacter,
  lookAlike,
  lookAlikeName,
  nameTooLong,
  privateCharacter,
  shortName,
} from "./invalid-upload-segment.ts";
import type { Option } from "../domain/option.ts";
import {
  firstSomeOf,
  fromNullishOr,
  map,
  none,
  orElse,
  some,
} from "../domain/option.ts";
import { admitChecked } from "../domain/segment.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import type { Target } from "../domain/target.ts";
import { windowsNameFault } from "../domain/win32-names.ts";

type UploadRule = (text: string) => Option<InvalidUploadSegment>;

/**
 * ext4 limits a name to 255 bytes. Windows limits it to 255 UTF-16 units.
 * The byte limit fits both, since each unit costs at least one byte.
 * Windows limits are listed in Microsoft's File System Functionality
 * Comparison.
 * @see https://docs.kernel.org/filesystems/ext4/directory.html
 */
const byteLimit = 255;

const emptyText = "";
const dot = ".";
const asciiUnit = /[^\u0080-\u{10ffff}]/gu;
const outsideThreeByteUnits = /[^\u0800-\ud7ff\ue000-\uffff]/gu;

/**
 * Beyond the Windows controls, refuse U+007F to U+009F and the Unicode
 * line and paragraph separators. These can break lines in logs or be read
 * as commands by a terminal, such as U+009B.
 */
const extraControl = /[\u007f-\u009f\u2028\u2029]/u;

/**
 * Refuse the 12 Unicode direction marks. For example, U+202E can make a
 * name ending in .exe appear to end in .jpg.
 * @see https://www.unicode.org/reports/tr9/
 */
const direction = /\p{Bidi_Control}/u;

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

const scriptBeforeJoiner = /* @__PURE__ */ new RegExp(
  joiningScriptCharacter + "$",
  "u",
);
const scriptAfterJoiner = /* @__PURE__ */ new RegExp(
  "^" + joiningScriptCharacter,
  "u",
);

/**
 * Private-use characters and noncharacters lack a portable name meaning.
 * Cygwin uses private-use characters to store punctuation Windows refuses,
 * such as the colon at U+F03A. Refusing them also costs private font glyphs.
 * @see https://cygwin.com/cygwin-ug-net/using-specialnames.html
 */
const privateUseOrNoncharacter = /\p{Co}|\p{Noncharacter_Code_Point}/u;

/**
 * Windows can turn the fraction slash, division slash, set minus, yen
 * and won signs into separators for older programs. Include the fullwidth
 * yen and won signs, which Unicode compatibility normalization reduces
 * to the ordinary signs. The other five survive that normalization.
 * @see https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WindowsBestFit/
 */
const separatorLookAlike = /[\u2044\u2215\u2216\u00a5\u20a9\uffe5\uffe6]/u;

const percent = "[%\u066a]";
const unsafeAscii = "[01][0-9a-f]|25|2[ef]|3[0-9a]|4[1-6]|5c|6[1-6]|7f";
const overlongStart = "c[01]|e0" + percent + "[89][0-9a-f]";
const unicodeEscape = "u[0-9a-f]{4}";

/**
 * Refuse ASCII escapes of dots, separators, colons and controls. Escapes
 * of percent signs, digits and A–F are also refused, since decoding them
 * can create another escape. Refuse %c0, %c1 and %e0 followed by %80
 * through %9f as starts of overly long UTF-8 encodings. Refuse %u plus
 * four hex digits. Each escape can use an ASCII or Arabic percent sign.
 * A plain percent sign and an encoded space such as %20 still pass.
 */
const unsafeEscape = /* @__PURE__ */ new RegExp(
  percent
    + "(?:"
    + unsafeAscii
    + "|"
    + overlongStart
    + "|"
    + unicodeEscape
    + ")",
  "iu",
);

/** A separator or a dot name, including dots followed by dots and spaces. */
const normalizedPathSyntax = /[/\\]|^\.[ .]*$/u;

/**
 * Refuse an initial ASCII dot, tilde or space, a Unicode dash or U+2212.
 * These can introduce hidden names, home folders or command options.
 * A no-break space is allowed.
 * @see
 * https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
 */
const unsafeStart = /^[.~ \p{Dash_Punctuation}\u2212]/u;

/**
 * Windows may read PROGRA~1 or GIT~1.TXT as an alias for another name.
 * Refuse at most eight characters ending in tilde and ASCII digits,
 * optionally with one dot and a one- to three-character ending.
 * An emoji counts as one character. FILE~1.tar.gz and FILE~1.html pass.
 * @see https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
const shortNameShape = /^(?=[^.]{1,8}(?:\.|$))[^.]*~[0-9]+(?:\.[^.]{1,3})?$/u;

/**
 * Checks an untrusted name and keeps its exact text as an ordinary
 * segment of the requested target. Every target applies the same rules.
 */
export const uploadSegment = <T extends Target>(target: T) =>
  admitChecked(target, uploadFault);

/** Counts bytes before running any other name rule. */
const uploadFault: UploadRule = text => {
  const bytes = byteCount(text);
  return bytes > byteLimit ? some(nameTooLong(bytes)) : boundedFault(text);
};

/**
 * Each UTF-16 unit costs one byte. Each non-ASCII unit adds another byte,
 * and units from U+0800 through U+FFFF add a third outside the surrogate
 * range. Each surrogate unit costs two, even when it stands alone.
 * Windows admission reports any unpaired surrogate after this check.
 */
const byteCount = (text: string): number => {
  const nonAscii = text.replace(asciiUnit, emptyText);
  const threeByteUnits = nonAscii.replace(outsideThreeByteUnits, emptyText);
  return text.length + nonAscii.length + threeByteUnits.length;
};

/** Windows faults precede the rules specific to uploads. */
const boundedFault: UploadRule = text => {
  const later = () => firstSomeOf(uploadRules.map(apply(text)));
  return pipe(windowsNameFault(text), orElse(later));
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

/** Finds the first invisible character outside the script and emoji uses. */
const refuseInvisible: UploadRule = text => {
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
 * NFKC replaces characters by compatible spellings, such as fullwidth
 * slash by slash. Refuse a separator, a dot name or an unsafe escape in
 * that copy. Also refuse a first character that becomes one dot, such as
 * U+2024. An ordinary leading dot is checked by the next rule.
 * @see https://www.unicode.org/reports/tr15/
 */
const refuseNormalized: UploadRule = text => {
  const normalized = text.normalize("NFKC");
  const becomesDot = (character: string) =>
    character !== dot && character.normalize("NFKC") === dot;
  const startsLikeDot = Array.from(text).slice(0, 1).some(becomesDot);
  const refused =
    normalizedPathSyntax.test(normalized)
    || unsafeEscape.test(normalized)
    || startsLikeDot;
  return refused ? some(lookAlikeName()) : none();
};

const uploadRules: ReadonlyArray<UploadRule> = [
  /* @__PURE__ */ refuseMatch(extraControl, forbiddenCharacter),
  /* @__PURE__ */ refuseMatch(direction, directionMark),
  refuseInvisible,
  /* @__PURE__ */ refuseMatch(privateUseOrNoncharacter, privateCharacter),
  /* @__PURE__ */ refuseMatch(separatorLookAlike, lookAlike),
  /* @__PURE__ */ refuseMatch(unsafeEscape, escapedCharacter),
  refuseNormalized,
  /* @__PURE__ */ refuseMatch(unsafeStart, leadingCharacter),
  /* @__PURE__ */ refuseMatch(shortNameShape, shortName),
];
