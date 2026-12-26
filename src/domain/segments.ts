import { pipe } from "./flow.ts";
import { hasHole } from "./holes.ts";
import type { InvalidSegment } from "./invalid-segment.ts";
import type { InvalidText } from "./invalid-text.ts";
import { invalidTextAt } from "./invalid-text.ts";
import type { NotAList } from "./list.ts";
import { isList, notAList } from "./list.ts";
import { fromNullishOr, match } from "./option.ts";
import type { Result } from "./result.ts";
import { all, fail, mapError } from "./result.ts";
import type { Segment } from "./segment.ts";
import type { Target } from "./target.ts";
import { notText } from "./text.ts";

/**
 * Checks every text against a target's rules and makes the names, in order,
 * or gives the first failure. `NotAList` takes precedence when the input
 * is a non-array or an array with a hole, such as `new Array(3)`.
 */
export const admitAll =
  <T extends Target>(
    admit: (text: string) => Result<Segment<T>, InvalidSegment<T>>,
  ) =>
  (
    texts: ReadonlyArray<string>,
  ): Result<ReadonlyArray<Segment<T>>, InvalidText<T> | NotAList> => {
    const refuseText = () => fail(notText());
    const admitText = match({ onNone: refuseText, onSome: admit });
    const admitAt = (_: unknown, position: number) =>
      pipe(
        texts[position],
        fromNullishOr,
        admitText,
        mapError(invalidTextAt<T>(position)),
      );
    const admitDense = () => all(Array.from({ length: texts.length }, admitAt));
    return isList(texts) && !hasHole(texts) ? admitDense() : fail(notAList());
  };
