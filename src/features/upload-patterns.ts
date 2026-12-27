/** The ASCII and the Arabic percent sign, as a character class. */
export const percent = "[%\u066a]";
const unsafeAscii = "[01][0-9a-f]|25|2[ef]|3[0-9a]|4[1-6]|5c|6[1-6]|7f";

/**
 * Prefixes of escapes that can spell a character in more bytes than it
 * needs. For example, `%f0%80%80%af` can be read as `/`. Match `%c0` and
 * `%c1` on their own. Match `%e0` before `%80` through `%9f`, `%f0` before
 * `%80` through `%8f`, `%f8` before `%80` through `%87`, and `%fc` before
 * `%80` through `%83`. Also match `%fe` and `%ff` before `%80` through
 * `%8f`, for decoders that accept these two as the first byte of a
 * character. A lone `%fa` in `50%fat-milk.jpg` is ordinary filename text.
 */
const overlongStart = /* @__PURE__ */ [
  "c[01]",
  "e0" + percent + "[89][0-9a-f]",
  "f0" + percent + "8[0-9a-f]",
  "f8" + percent + "8[0-7]",
  "fc" + percent + "8[0-3]",
  "f[ef]" + percent + "8[0-9a-f]",
].join("|");
const unicodeEscape = "u[0-9a-f]{4}";

/**
 * Refuse ASCII escapes of dots, separators, colons and controls. Escapes
 * of percent signs, digits and A–F are also refused, since decoding them
 * can create another escape. Refuse %u plus four hex digits. Each escape
 * can use an ASCII or Arabic percent sign. A plain percent sign and an
 * encoded space such as `%20` still pass. Refuse prefixes in
 * `overlongStart` even when the rest of the escape is missing.
 */
export const unsafeEscape = /* @__PURE__ */ new RegExp(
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

/**
 * Windows may read PROGRA~1 or GIT~1.TXT as an alias for another name.
 * Refuse at most eight characters ending in tilde and ASCII digits,
 * optionally with one dot and a one- to three-character ending.
 * An emoji counts as one character. FILE~1.tar.gz and FILE~1.html pass.
 * @see https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
export const shortNameShape =
  /^(?=[^.]{1,8}(?:\.|$))[^.]*~[0-9]+(?:\.[^.]{1,3})?$/u;
