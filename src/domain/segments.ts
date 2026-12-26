import { withoutHoles } from "./holes.ts";
import { pipe } from "./flow.ts";
import type { InvalidSegment } from "./invalid-segment.ts";
import type { InvalidText } from "./invalid-text.ts";
import { invalidTextAt } from "./invalid-text.ts";
import type { NotAList } from "./list.ts";
import { isList, notAList } from "./list.ts";
import type { Result } from "./result.ts";
import { all, fail, mapError } from "./result.ts";
import type { Segment } from "./segment.ts";
import type { Target } from "./target.ts";

/**
 * Checks every text against a target's rules and makes the names, in order,
 * or gives the first failure. An input that is not a list is refused before
 * its texts are read. Holes in a sparse array are skipped, as `directory`
 * skips them, and still count towards the position of a later text.
 */
export const admitAll =
  <T extends Target>(
    admit: (text: string) => Result<Segment<T>, InvalidSegment<T>>,
  ) =>
  (
    texts: ReadonlyArray<string>,
  ): Result<ReadonlyArray<Segment<T>>, InvalidText<T> | NotAList> => {
    const admitEach = (text: string, position: number) =>
      pipe(text, admit, mapError(invalidTextAt<T>(position)));
    return isList(texts)
      ? pipe(texts.map(admitEach), withoutHoles, all)
      : fail(notAList());
  };
