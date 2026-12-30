import { placeNames } from "./attack-names.ts";
import { posixPaths } from "./attack-posix-paths.ts";
import { shareAttacks } from "./attack-shares.ts";
import { textNames } from "./attack-text-names.ts";
import type { AttackTable } from "./attack-types.ts";
import { urlPaths } from "./attack-url-paths.ts";
import { win32Paths } from "./attack-win32-paths.ts";

/**
 * Every known path attack, with an answer written by hand from the rules.
 * A test on another machine or of a stricter check can import this table.
 */
export const attacks: AttackTable = {
  names: [...placeNames, ...textNames],
  posix: posixPaths,
  win32: win32Paths,
  url: urlPaths,
  shares: shareAttacks,
};
