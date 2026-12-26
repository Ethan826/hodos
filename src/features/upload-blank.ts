import type { Option } from "../domain/option.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import type { InvalidUploadSegment } from "./invalid-upload.ts";
import {
  invisibleCharacter,
  leadingCharacter,
  whiteSpace,
} from "./invalid-upload.ts";

type BlankRule = (text: string) => Option<InvalidUploadSegment>;

/**
 * U+2800 is the braille pattern with no raised dots, which looks like a
 * space. The other branch is every character of the Unicode category Cf
 * (format), such as U+FFF9, which marks the start of a note that belongs
 * between two lines of text.
 *
 * U+200C and U+200D are in Cf too. They are left out here because
 * `refuseInvisible` has already checked them, and permits them between
 * letters of some scripts and in emoji. That rule covers most of Cf. The
 * 32 characters that only this rule refuses are U+FFF9 to U+FFFB, marks
 * that arrange Egyptian hieroglyphs, and signs that enclose or precede
 * letters and digits. A font can show those signs, such as the Arabic end
 * of verse U+06DD, so a few names lose a character that people see.
 * @see https://www.unicode.org/reports/tr44/#General_Category_Values
 */
const blankOrFormat = /\u2800|(?![\u200c\u200d])\p{Cf}/u;

/**
 * White space at the start, such as the no-break space U+00A0. The
 * property White_Space also has the ASCII space, tabs and line breaks,
 * which earlier rules refuse at the start.
 * @see https://www.unicode.org/reports/tr44/#White_Space
 */
const whiteStart = /^\p{White_Space}/u;

/**
 * White space followed by more white space or by the end of the name. The
 * first match is the first character of its run, because a match needs only
 * one more character. The time therefore grows with the length of the name.
 * The end of the name is written `(?![^])`, which means that no character
 * follows.
 */
const runOrEnd = /\p{White_Space}(?:\p{White_Space}|(?![^]))/u;

/**
 * Refuses U+2800 and format characters anywhere in a name. Forty of them
 * can push `.exe` out of view in `report.pdf`, 40 blanks, `.exe`.
 */
export const refuseBlank: BlankRule = /* @__PURE__ */ refuseMatch(
  blankOrFormat,
  invisibleCharacter,
);

/** Refuses a name that starts with white space of any kind. */
export const refuseWhiteStart: BlankRule = /* @__PURE__ */ refuseMatch(
  whiteStart,
  leadingCharacter,
);

/**
 * Refuses white space at the end of a name, and two or more white space
 * characters in a row anywhere, because a long run can push the ending out
 * of view. One space between other characters passes, whether it is ASCII
 * or, as in Japanese names, U+3000. The fault has the index of the first
 * character of the run.
 */
export const refuseWhiteSpace: BlankRule = /* @__PURE__ */ refuseMatch(
  runOrEnd,
  whiteSpace,
);
