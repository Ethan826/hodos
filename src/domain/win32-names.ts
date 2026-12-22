import {
  forbiddenCharacter,
  reservedName,
  trailingDotOrSpace,
} from "./invalid-segment.ts"
import type { Names } from "./segment-rules.ts"
import { commonRules, refuseMatch } from "./segment-rules.ts"

/** Both separators, the characters Windows keeps, and U+0000 to U+001F. */
const refusedCharacter = /[<>:"/\\|?*]|(?!\u007f)(?=\p{ASCII})\p{Cc}/u

/** The dots and spaces that end a name. Windows drops them without a word. */
const trailing = /(?<![ .])[ .]+$/u

/**
 * A name kept for a device. Windows ignores its case, an extension, and
 * spaces before the extension, so `nul .txt` is the device `NUL`.
 */
const device =
  /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/iu

/** The rules for names of this target. */
export const names: Names<"win32"> = {
  target: "win32",
  rules: [
    ...commonRules,
    /* @__PURE__ */ refuseMatch(refusedCharacter, forbiddenCharacter),
    /* @__PURE__ */ refuseMatch(trailing, trailingDotOrSpace),
    /* @__PURE__ */ refuseMatch(device, reservedName),
  ],
}
