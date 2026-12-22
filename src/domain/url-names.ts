import { forbiddenCharacter } from "./invalid-segment.ts"
import type { Names } from "./segment-rules.ts"
import { commonRules, refuseMatch } from "./segment-rules.ts"

/**
 * The separator, the backslash, which URL parsers read as a separator, and
 * the ASCII control characters. U+0080 to U+009F are accepted, so `\p{Cc}`
 * alone would refuse too much.
 */
const refusedCharacter = /[/\\]|(?=\p{ASCII})\p{Cc}/u

/** The rules for names of this target. */
export const names: Names<"url"> = {
  target: "url",
  rules: [
    ...commonRules,
    /* @__PURE__ */ refuseMatch(refusedCharacter, forbiddenCharacter),
  ],
}
