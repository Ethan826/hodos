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
 * The 13 format characters that a font draws, as the inside of a character
 * class: signs that enclose or precede letters and digits, such as the
 * Arabic end of verse U+06DD, which has the number of the verse inside it.
 * Unicode calls them Prepended_Concatenation_Mark, a property that regular
 * expressions in JavaScript do not have.
 * @see https://www.unicode.org/reports/tr44/#Prepended_Concatenation_Mark
 */
const visibleSigns =
  "\\u0600-\\u0605\\u06dd\\u070f\\u0890\\u0891\\u08e2\\u{110bd}\\u{110cd}";

/**
 * U+2800 is the braille pattern with no raised dots, which looks like a
 * space. The other branch is every character of the Unicode category Cf
 * (format) that draws nothing, such as U+FFF9, which marks the start of a
 * note that belongs between two lines of text.
 *
 * U+200C and U+200D are in Cf too. They are left out here because
 * `refuseInvisible` has already checked them, and permits them between
 * letters of some scripts and in emoji. That rule covers most of Cf. The
 * characters that only this rule refuses are U+2800, U+FFF9 to U+FFFB and the
 * marks U+13430 to U+1343F, which arrange Egyptian hieroglyphs.
 * @see https://www.unicode.org/reports/tr44/#General_Category_Values
 */
const blankOrFormat = /* @__PURE__ */ new RegExp(
  "\\u2800|(?![\\u200c\\u200d])(?![" + visibleSigns + "])\\p{Cf}",
  "u",
);

/**
 * White space at the start, such as the no-break space U+00A0. The
 * property White_Space also has the ASCII space, tabs and line breaks,
 * which earlier rules refuse at the start.
 * @see https://www.unicode.org/reports/tr44/#White_Space
 */
const whiteStart = /^\p{White_Space}/u;

/**
 * Three white space characters in a row, or one or two before the end of the
 * name. The first match is the first character of its run, because a longer
 * run matches the first branch there. A match looks at three characters at
 * most, so the time grows with the length of the name. The end of the name is
 * written `(?![^])`, which means that no character follows.
 */
const runOrEnd = /\p{White_Space}{3}|\p{White_Space}{1,2}(?![^])/u;

/**
 * Refuses U+2800 and format characters anywhere in a name. A long row of
 * U+2800 looks like empty space, so in `report.pdf`, 40 of them and `.exe`, a
 * reader can miss the real ending.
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
 * Refuses white space at the end of a name, and three or more white space
 * characters in a row anywhere, because a long run can push the ending out
 * of view. One or two between other characters pass, whether they are ASCII
 * or, as in Japanese names, U+3000. People type two by accident, as in
 * `Invoice  2026.pdf`. The fault has the index of the first character of the
 * run.
 */
export const refuseWhiteSpace: BlankRule = /* @__PURE__ */ refuseMatch(
  runOrEnd,
  whiteSpace,
);
