import type { InvalidText } from "./invalid-text.ts"
import type { TaggedUnion } from "./tagged.ts"
import type { Anchor, Endpoint, Target } from "./target.ts"

/**
 * Why a text is not the path that the caller asked for. `position` counts
 * the names of the path from 0. No failure holds the text itself.
 */
export type InvalidPath<T extends Target> = TaggedUnion<{
  InvalidRoot: object
  WrongAnchor: { expected: Anchor }
  WrongEndpoint: { expected: Endpoint<T> }
  InvalidName: InvalidText<T>
}>

/** The failure of a text whose root the target does not allow. */
export const invalidRoot = (): InvalidPath<never> => ({ _tag: "InvalidRoot" })

/** The failure of a path that does not start where it was expected to. */
export const wrongAnchor = (expected: Anchor): InvalidPath<never> => ({
  _tag: "WrongAnchor",
  expected,
})

/** The failure of a path that does not end as it was expected to. */
export const wrongEndpoint = <T extends Target>(
  expected: Endpoint<T>,
): InvalidPath<T> => ({ _tag: "WrongEndpoint", expected })

/** The failure of one name in the path. */
export const invalidName = <T extends Target>(
  name: InvalidText<T>,
): InvalidPath<T> => ({ _tag: "InvalidName", ...name })
