import { flow } from "./flow.ts"
import { withoutHoles } from "./holes.ts"
import type { InvalidText } from "./invalid-text.ts"
import { invalidTextAt } from "./invalid-text.ts"
import type { Result } from "./result.ts"
import { all, mapError } from "./result.ts"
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
  <T extends Target>(target: T) =>
  (
    texts: ReadonlyArray<string>,
  ): Result<ReadonlyArray<Segment<T>>, InvalidText> => {
    const admitEach = (text: string, position: number) =>
      admitAt(target)(position)(text)
    return all(withoutHoles(texts.map(admitEach)))
  }

/** Checks the text at a position. A failure says where in the list it was. */
const admitAt =
  <T extends Target>(target: T) =>
  (
    position: number,
  ): ((text: string) => Result<Segment<T>, InvalidText>) =>
    flow(admit(target), mapError(invalidTextAt(position)))
