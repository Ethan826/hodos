import type { PathAnswer, PathAttack } from "./attack-types.ts";
import { at, both, forbidden, trailing } from "./attack-answers.ts";
import { posixPaths } from "./attack-posix-paths.ts";

/** The POSIX attack answers that change under Windows name admission. */
const nativeAnswers: Readonly<
  Partial<Record<string, Pick<PathAttack<"native">, "strict" | "lenient">>>
> = {
  "dots that a filter turns into two": both(at(0, trailing(0))),
  "a Windows path": both(at(0, forbidden(1))),
  "a Windows path with slashes": both(at(0, forbidden(1))),
  "a file address": both(at(0, forbidden(4))),
  "Windows climbing in one name": both(at(0, forbidden(1))),
};

/** Keep an explicit answer for each reader when only name rules differ. */
const nativePosixAttack = (
  attack: PathAttack<"posix">,
): PathAttack<"native"> => {
  const changed = nativeAnswers[attack.attack];
  const strict: PathAnswer<"native"> = attack.strict;
  const lenient: PathAnswer<"native"> = attack.lenient;
  return { ...attack, strict, lenient, ...changed };
};

/** POSIX native texts retain the original cases and the stricter answers. */
export const posixNativeAttacks = posixPaths.map(({ family, attacks }) => ({
  family,
  attacks: attacks.map(nativePosixAttack),
}));
