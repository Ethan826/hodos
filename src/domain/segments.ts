import { withoutHoles } from "./holes.ts"
import type { InvalidSegment } from "./invalid-segment.ts"
import type { InvalidText } from "./invalid-text.ts"
import { invalidText } from "./invalid-text.ts"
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
export const admitAll = <T extends Target>(
  target: T,
  texts: ReadonlyArray<string>,
): Result<ReadonlyArray<Segment<T>>, InvalidText> => {
  const admitAt = (text: string, position: number) => {
    const locate = (reason: InvalidSegment) => invalidText(position, reason)
    return mapError(admit(target, text), locate)
  }
  return all(withoutHoles(texts.map(admitAt)))
}
