import { flow } from "../domain/flow.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import { lookAlike, lookAlikeName } from "./invalid-upload.ts";

// Older Windows programs use character sets called code pages, such as 1253
// for Greek. When a page lacks a character of a name, Windows can write a
// similar one, which Microsoft calls the best fit. A name that was safe can
// then have a separator, a dot or a colon. The rules here refuse names that
// can become another path. See
// https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WindowsBestFit/

/**
 * The acute accent U+00B4 and the similar letter U+02CA, which become `/`
 * on some pages. Unicode normalization turns U+1FFD into U+00B4.
 */
const accentLikeSlash = /[\u00b4\u02ca\u1ffd]/u;

/**
 * The characters that count as dots in the compatibility decomposition
 * (NFKD) of the name. U+00B7, U+066C and U+2022 (a bullet) remain and can
 * become dots on a code page. Pages such as 437, 850, 858 and 860 can turn
 * raw `…` into one dot. NFKD writes it as three dots. Counting all three
 * deliberately refuses more names, such as `aŠ…Šb`.
 */
const dotsThatSurviveDecomposition = "\\u00b7\\u066c\\u2022";
const dots = "." + dotsThatSurviveDecomposition;

/** Characters that can become one dot and lack a one-dot NFKD spelling. */
export const codePageDots = dotsThatSurviveDecomposition + "\\u2026";

/**
 * Page 860 can turn `Š` (U+0160) into `\` and U+0301 into `/`. U+0301 is the
 * accent of an `é` that is written as two characters, as in the names on
 * some macOS disks. NFKD writes `Š` as `S` and U+030C. Another combining
 * mark can stand between those two.
 * @see https://developer.apple.com/library/archive/qa/qa1173/_index.html
 */
const separators = "(?:S\\p{M}*\\u030c|\\u0301)";

/**
 * One of those characters at the start. The name becomes a path from the root
 * of a drive, so `Škoda.pdf` is refused. `file-Škoda.pdf` and `Dušan
 * Šimek.pdf` pass, because they stay in their folder.
 */
const rootName = /* @__PURE__ */ new RegExp("^" + separators, "u");

/** Two or more of the dots. Spaces may stand after each of them. */
const dotRun = `[${dots}] *[${dots}][${dots} ]*`;

/**
 * One of the dots alone, or a run of them with a separator or an end of the
 * name on each side. For example, `aŠ..Šb` becomes `a\..\b`. Windows drops
 * spaces at the end of a name, so `.. ` is `..` too. `•••.txt`, `aŠ.Šb` and
 * `hm...Štefan.txt` pass.
 */
const parentName = /* @__PURE__ */ new RegExp(
  `^[${dots}]$|(?:^|${separators})${dotRun}(?:${separators}|$)`,
  "u",
);

/**
 * A first character that can become a dot, and then a letter, a digit or an
 * underscore. For example, `•htaccess` becomes `.htaccess`, a file with
 * settings for the Apache web server. U+0387 becomes U+00B7 under Unicode
 * normalization. The rule reads the name as it is, because `…` becomes one dot
 * on a page and three dots in NFKD. `• list.txt` and `•••.txt` pass.
 * @see https://httpd.apache.org/docs/current/howto/htaccess.html
 */
const hiddenName = /* @__PURE__ */ new RegExp(
  `^[${codePageDots}\\u0387][\\p{L}\\p{N}\\p{Connector_Punctuation}]`,
  "u",
);

/**
 * One character with optional combining marks, then a colon look-alike.
 * U+0589, U+2026, U+2236, U+FE55 and U+FF1A can become a colon on a code
 * page. U+2A74 (`⩴`) and U+FE13 begin with a colon after compatibility
 * normalization. `C：a.txt` can become `C:a.txt`, a path relative to the
 * current directory on drive C. The rule also covers letters such as `É`
 * that can become ASCII letters. Han, Bopomofo, hiragana, katakana, Hangul
 * and decimal digits are exempt, so `例：a.pdf` and `1：a.txt` pass.
 */
const driveName = /* @__PURE__ */ new RegExp(
  "^(?![\\p{Script=Han}\\p{Script=Bopomofo}\\p{Script=Hiragana}"
    + "\\p{Script=Katakana}\\p{Script=Hangul}\\p{Nd}])."
    + "\\p{M}*[\\u0589\\u2026\\u2236\\u2a74\\ufe13\\ufe55\\uff1a]",
  "u",
);

/**
 * Reads the compatibility decomposition (NFKD) that a program can use
 * before converting the name to a code page.
 * @see https://www.unicode.org/reports/tr15/
 */
const decompose = (text: string): string => text.normalize("NFKD");

/** Reports the original UTF-16 index of an accent that can become `/`. */
export const refuseAccent = /* @__PURE__ */ refuseMatch(
  accentLikeSlash,
  lookAlike,
);

/**
 * Refuses a name that becomes a path from a root, such as `\koda.pdf`.
 * The index is always zero in both the original text and its NFKD form.
 */
export const refuseRootName = /* @__PURE__ */ flow(
  decompose,
  /* @__PURE__ */ refuseMatch(rootName, lookAlike),
);

/** Refuses a name that becomes `.`, `..` or a path through `..`. */
export const refuseParentName = /* @__PURE__ */ flow(
  decompose,
  /* @__PURE__ */ refuseMatch(parentName, lookAlikeName),
);

/** Refuses a name that becomes a path on a drive, such as `C:a.txt`. */
export const refuseDriveName = /* @__PURE__ */ refuseMatch(
  driveName,
  lookAlikeName,
);

/** Refuses a name that becomes a hidden one, such as `.htaccess`. */
export const refuseHiddenName = /* @__PURE__ */ refuseMatch(
  hiddenName,
  lookAlikeName,
);
