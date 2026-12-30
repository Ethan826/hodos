import { pipe } from "./flow.ts";
import { hasHole, withoutHoles } from "./holes.ts";
import type { InvalidSegment } from "./invalid-segment.ts";
import type { InvalidText } from "./invalid-text.ts";
import { invalidTextAt } from "./invalid-text.ts";
import type { NotAList } from "./list.ts";
import { isList, notAList } from "./list.ts";
import type { NotANameAt } from "./name-kind.ts";
import { notANameAt } from "./name-kind.ts";
import { fromNullishOr, match } from "./option.ts";
import type { Result } from "./result.ts";
import { all, fail, mapError, succeed } from "./result.ts";
import type { Segment } from "./segment.ts";
import { isSegment } from "./segment.ts";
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

/**
 * Checks that an input is a list without holes, and that every item is a name
 * of the target. It gives the first item that is not one, with its position.
 * On success it gives a copy, so the names that it checked are the names that
 * the caller uses.
 */
export const checkNames =
  <T extends Target>(target: T) =>
  (
    names: ReadonlyArray<Segment<T>>,
  ): Result<ReadonlyArray<Segment<T>>, NotAList | NotANameAt> =>
    isList(names) ? checkItems(target, names) : fail(notAList());

/** Refuses a hole, wherever it is, before any item is checked. */
const checkItems = <T extends Target>(
  target: T,
  names: ReadonlyArray<Segment<T>>,
): Result<ReadonlyArray<Segment<T>>, NotAList | NotANameAt> => {
  const items = withoutHoles(names);
  return keptEveryItem(names, items)
    ? checkEach(target, items)
    : fail(notAList());
};

/** Checks the items of a list that has no holes. */
const checkEach = <T extends Target>(
  target: T,
  items: ReadonlyArray<Segment<T>>,
): Result<ReadonlyArray<Segment<T>>, NotANameAt> => {
  const isName = isSegment(target);
  const isOther = (item: unknown) => !isName(item);
  const position = items.findIndex(isOther);
  return allNames(position) ? succeed(items) : fail(notANameAt(position));
};

/** Whether the copy kept an item for every position in the original. */
const keptEveryItem = (
  names: ReadonlyArray<unknown>,
  items: ReadonlyArray<unknown>,
): boolean => items.length === names.length;

/** Whether the search found no item to refuse. */
const allNames = (position: number): boolean => position < 0;
