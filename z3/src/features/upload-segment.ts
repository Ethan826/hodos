import { apply, pipe } from "../domain/flow.ts";
import { forbiddenCharacter } from "../domain/invalid-segment.ts";
import type { InvalidUploadSegment } from "./invalid-upload.ts";
import {
  directionMark,
  escapedCharacter,
  leadingCharacter,
  lookAlike,
  lookAlikeName,
  nameTooLong,
  privateCharacter,
  shortName,
} from "./invalid-upload.ts";
import type { Option } from "../domain/option.ts";
import { firstSomeOf, none, orElse, some } from "../domain/option.ts";
import { admitChecked } from "../domain/segment.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import type { Target } from "../domain/target.ts";
import { isDeviceName, windowsNameFault } from "../domain/win32-names.ts";
import {
  refuseBlank,
  refuseWhiteSpace,
  refuseWhiteStart,
} from "./upload-blank.ts";
import {
  refuseAccent,
  refuseDriveName,
  refuseHiddenName,
  refuseParentName,
  refuseRootName,
} from "./upload-converted.ts";
import { refuseInvisible } from "./upload-invisible.ts";
import { shortNameShape, unsafeEscape } from "./upload-patterns.ts";
import { refuseSign } from "./upload-signs.ts";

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

/** A separator or a dot name, including dots followed by dots and spaces. */
const normalizedPathSyntax = /[/\\]|^\.[ .]*$/u;

/**
 * Refuse an initial ASCII dot, tilde or space, a Unicode dash or U+2212.
 * These can introduce hidden names, home folders or command options.
 * `refuseWhiteStart` refuses the other kinds of white space.
 * @see
 * https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
 */
const unsafeStart = /^[.~ \p{Dash_Punctuation}\u2212]/u;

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

/**
 * Another program can turn `ＮＵＬ.txt` into `NUL.txt` by applying NFKC.
 * Refuse a device name in that spelling, with or without an extension.
 * `còn.txt` passes because NFKC keeps its accent.
 * @see https://www.unicode.org/reports/tr15/
 */
const refuseDeviceLookAlike: UploadRule = text => {
  const normalized = text.normalize("NFKC");
  return isDeviceName(normalized) ? some(lookAlikeName()) : none();
};

/**
 * The first rule that a name breaks gives the fault. A new rule goes at the
 * end, so that a name which an earlier version refused keeps its fault.
 */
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
  refuseBlank,
  refuseWhiteStart,
  refuseWhiteSpace,
  refuseAccent,
  refuseRootName,
  refuseParentName,
  refuseDriveName,
  refuseHiddenName,
  refuseSign,
  refuseDeviceLookAlike,
];
