import type { AnyPath } from "../domain/path.ts";
import { startOf } from "../domain/path.ts";
import { startRoot } from "../domain/start.ts";
import type { Target } from "../domain/target.ts";

/** An empty word leaves a separator in front of the next word. */
const emptyWord = "";

/**
 * The words that a path's root is written with, before separators join them.
 * `C:\` has the word `C:`. `\\server\docs\` has two empty words, `server` and
 * `docs`. A single slash has one empty word, and a relative path has none.
 */
export const rootWordsOf = <T extends Target>(
  path: AnyPath<T>,
): ReadonlyArray<string> => {
  const root = startRoot(startOf(path));
  switch (root.kind) {
    case "relative":
      return [];
    case "slash":
      return [emptyWord];
    case "drive":
      return [root.letter + ":"];
    case "share":
      return [emptyWord, emptyWord, root.server, root.share];
  }
};
