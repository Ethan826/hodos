import { forbiddenCharacter } from "./invalid-segment.ts"
import type { Names } from "./segment-rules.ts"
import { commonRules, refuseMatch } from "./segment-rules.ts"

/** The separator, and NUL, which ends a path in C. */
const refusedCharacter = /[/\0]/u

/** The rules for names of this target. */
export const names: Names<"posix"> = {
  target: "posix",
  rules: [
    ...commonRules,
    /* @__PURE__ */ refuseMatch(refusedCharacter, forbiddenCharacter),
  ],
}
