import { flow } from "./flow.ts"
import { withoutHoles } from "./holes.ts"
import type { InvalidText } from "./invalid-text.ts"
import { invalidTextAt } from "./invalid-text.ts"
import type { Result } from "./result.ts"
import { all, mapError } from "./result.ts"
import type { Names } from "./segment-rules.ts"
import type { Segment } from "./segment.ts"
import { admit } from "./segment.ts"
import type { Target } from "./target.ts"

/**
 * Checks every text against a target's rules and makes the names, in order,
 * or gives the first failure. Holes in a sparse array are skipped, as
 * `directory` skips them, and still count towards the position of a later
 * text.
 */
export const admitAll =
  <T extends Target>(names: Names<T>) =>
  (
    texts: ReadonlyArray<string>,
  ): Result<ReadonlyArray<Segment<T>>, InvalidText<T>> => {
    const admitEach = (text: string, position: number) =>
      admitAt(names)(position)(text)
    return all(withoutHoles(texts.map(admitEach)))
  }

/** Checks the text at a position. A failure says where in the list it was. */
const admitAt =
  <T extends Target>(names: Names<T>) =>
  (
    position: number,
  ): ((text: string) => Result<Segment<T>, InvalidText<T>>) =>
    flow(admit(names), mapError(invalidTextAt(position)))
