import { flow } from "../domain/flow.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import { lookAlike, lookAlikeName } from "./invalid-upload.ts";

// Older Windows programs use character sets called code pages, such as 1253
// for Greek. When a page lacks a character of a name, Windows can write a
// similar one. A name that was safe can then have a separator or a colon.
// The rules here refuse such names. Microsoft describes the replacement at
// https://learn.microsoft.com/en-us/windows/win32/intl/code-pages

/**
 * The acute accent U+00B4 and the similar letter U+02CA, which become `/`
 * on some pages. Unicode normalization turns U+1FFD into U+00B4.
 */
const accentLikeSlash = /[\u00b4\u02ca\u1ffd]/u;

/**
 * The dot and the characters that become one, as the inside of a character
 * class: U+00B7, U+066C and U+2022 (a bullet). The rule that uses them reads
 * the NFKD form of a name, which already writes `…` as three dots.
 */
const dots = ".\\u00b7\\u066c\\u2022";

/**
 * Characters of ordinary names that become a separator on page 860 or on
 * similar pages. `Š` (U+0160) becomes `\`. U+0301, the accent that macOS
 * puts after an `e` to write `é`, becomes `/`. The rules below look for them in
 * the decomposed form of a name (NFD), which writes `Š` as `S` and U+030C.
 * Another mark can stand between those two.
 */
const separators = "(?:S\\p{M}*\\u030c|\\u0301)";

/**
 * One of those characters at the start. The name becomes a path from the root
 * of a drive, so `Škoda.pdf` is refused. `file-Škoda.pdf` and `Dušan
 * Šimek.pdf` pass, because they stay in their folder.
 */
const rootName = /* @__PURE__ */ new RegExp("^" + separators, "u");

/**
 * One of the dots alone, or two or more with a separator or an end of the
 * name on each side. For example, `aŠ..Šb` becomes `a\..\b`. Spaces may
 * stand after the first dot, because Windows drops them at the end of a name.
 * `•••.txt` and `hm...Štefan.txt` pass.
 */
const parentName = /* @__PURE__ */ new RegExp(
  `^[${dots}]$|(?:^|${separators})[${dots}]` + `[${dots} ]+(?:${separators}|$)`,
  "u",
);

/**
 * One character and then a character that becomes a colon: U+0589, U+2026,
 * U+2236, U+2A74 (`⩴`), U+FE13, U+FE55 or U+FF1A. For example, `C：a.txt` with
 * U+FF1A becomes `C:a.txt`, a file on drive C. Many letters become one of A to
 * Z, such as `É`, so the rule refuses any first character, with or without
 * accents after it. Chinese, Japanese and Korean characters and digits do not
 * become a drive letter, so `例：a.pdf` and `1：a.txt` pass. `Q：a.txt` is
 * refused.
 */
const driveName = /* @__PURE__ */ new RegExp(
  "^(?![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}"
    + "\\p{Script=Hangul}\\p{Nd}])."
    + "\\p{M}*[\\u0589\\u2026\\u2236\\u2a74\\ufe13\\ufe55\\uff1a]",
  "u",
);

/** Refuses an accent that becomes `/`, and reports where it is. */
export const refuseAccent = /* @__PURE__ */ refuseMatch(
  accentLikeSlash,
  lookAlike,
);

/** The decomposed form, in which `é` is an `e` and an accent. */
const decompose = (text: string): string => text.normalize("NFD");

/**
 * NFKD also replaces a character by plainer ones, such as `‥` (U+2025) by
 * two dots. A program can do that before it converts the name to a page.
 */
const decomposePlainly = (text: string): string => text.normalize("NFKD");

/** Refuses a name that becomes a path from a root, such as `\koda.pdf`. */
export const refuseRootName = /* @__PURE__ */ flow(
  decompose,
  /* @__PURE__ */ refuseMatch(rootName, lookAlike),
);

/** Refuses a name that becomes `.`, `..` or a path through `..`. */
export const refuseParentName = /* @__PURE__ */ flow(
  decomposePlainly,
  /* @__PURE__ */ refuseMatch(parentName, lookAlikeName),
);

/** Refuses a name that becomes a path on a drive, such as `C:a.txt`. */
export const refuseDriveName = /* @__PURE__ */ refuseMatch(
  driveName,
  lookAlikeName,
);
