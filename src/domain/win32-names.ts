import { reservedName, trailingDotOrSpace } from "./invalid-segment.ts"
import type { Rule } from "./segment-rules.ts"
import { refuseMatch } from "./segment-rules.ts"
import { admit } from "./segment.ts"

/** The Windows forbidden characters and controls (ruling 5). */
const refusedCharacter = /[<>:"/\\|?*]|(?!\u007f)(?=\p{ASCII})\p{Cc}/u

/** One complete final run of dots or spaces, with linear search cost. */
const trailing = /(?<![ .])[ .]+$/u

/** Device names, even before extensions, with spaces before the dot. */
const device =
  /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/iu

/** The Windows-only faults, checked after common faults. */
const windowsRules: ReadonlyArray<Rule<"win32">> = [
  /* @__PURE__ */ refuseMatch<"win32">(trailing, trailingDotOrSpace),
  /* @__PURE__ */ refuseMatch<"win32">(device, reservedName),
]

/**
 * Checks a Windows name, keeping its original text. Empty names, dot
 * segments, unpaired surrogates, forbidden characters, trailing dots or
 * spaces and reserved device names are refused. Names that differ only in
 * case are different here. A valid name gives no protection against
 * symbolic links or file systems that ignore letter case or Unicode form.
 */
export const segment = /* @__PURE__ */ admit(
  "win32", refusedCharacter, windowsRules,
)
