import { reservedName, trailingDotOrSpace } from "./invalid-segment.ts";
import type { Rule } from "./segment-rules.ts";
import { firstFault, refuseMatch } from "./segment-rules.ts";
import { admitChecked } from "./segment.ts";

/**
 * Refuses the nine characters `< > : " / \ | ? *` and U+0000 to U+001F.
 * U+007F and U+0080 to U+009F are allowed. The Unicode control-character
 * class `\p{Cc}` includes these too, so the pattern limits it to ASCII and
 * excludes U+007F explicitly.
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
const refusedCharacter = /[<>:"/\\|?*]|(?!\u007f)(?=\p{ASCII})\p{Cc}/u;

/**
 * Refuses a name ending in a dot or space, which the Windows shell does
 * not support, even if the file system does. A leading dot or space is
 * allowed (`.temp` or ` temp`).
 *
 * The match starts at the beginning of the final run (`a. .` gives index 1),
 * so the lookbehind prevents rescanning every suffix of a long run.
 * With the `u` flag, this pattern exhausted the stack on Node 24.0.0 and
 * 24.13.0 with a run of about 8.4 million dots and spaces in a string
 * containing a character above U+00FF. The regression test is
 * `test/facade/long-windows-names.test.ts`. Both character classes match only
 * ASCII dots and spaces, so removing the flag preserves the match and its
 * UTF-16 index.
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
const trailing = /(?<![ .])[ .]+$/;

/**
 * Windows reserves certain names for devices, such as `NUL`. Refuse `CON`,
 * `PRN`, `AUX`, `NUL`, and `COM` and `LPT` followed by 1–9 or superscript
 * 1, 2 or 3, in any letter case. Windows treats `NUL.tar.gz` like `NUL`
 * and the superscripts as digits. `COM0`, `COM10` and `NULL` are allowed.
 *
 * Hodos also reserves `CONIN$` and `CONOUT$` and refuses spaces before a dot
 * after any of these names (`NUL .txt`).
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
const device =
  /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/iu;

/**
 * Common faults come first, then trailing dots or spaces, then devices.
 * `CON ` and `AUX.` therefore give `TrailingDotOrSpace`.
 */
const windowsRules: ReadonlyArray<Rule<"win32">> = [
  /* @__PURE__ */ refuseMatch(trailing, trailingDotOrSpace),
  /* @__PURE__ */ refuseMatch(device, reservedName),
];

/**
 * Matches the same device names as Windows segment admission. The match
 * ignores letter case and allows an extension and ASCII spaces before its
 * dot, as in `nul .txt`. The dotless i in `CONıN$` stays distinct from `I`.
 */
export const isDeviceName = (name: string): boolean => device.test(name);

/** Reports the first Windows name fault, in Windows admission order. */
export const windowsNameFault = /* @__PURE__ */ firstFault<"win32">(
  refusedCharacter,
  windowsRules,
);

/**
 * Checks a Windows name, keeping its original text. Empty names, dot
 * segments, unpaired surrogates, forbidden characters, trailing dots or
 * spaces and reserved device names are refused. Names that differ only in
 * case are different here. A valid name gives no protection against
 * symbolic links or file systems that ignore letter case or Unicode form.
 */
export const segment = /* @__PURE__ */ admitChecked("win32", windowsNameFault);
