import type { TaggedUnion } from "./tagged.ts"

/** The names that mean a directory itself or its parent, never a child. */
export type DotName = "." | ".."

/**
 * Why a text is not a valid name. Each `index` is the UTF-16 index of the
 * first offending unit.
 */
export type InvalidSegment = TaggedUnion<{
  EmptySegment: object
  DotSegment: { text: DotName }
  UnpairedSurrogate: { index: number }
  ForbiddenCharacter: { index: number }
}>

/** The failure of a text with no characters. */
export const emptySegment: InvalidSegment = { _tag: "EmptySegment" }

/** The failure of `.` or `..`. */
export const dotSegment = (text: DotName): InvalidSegment => ({
  _tag: "DotSegment",
  text,
})

/** The failure of a text with half of a surrogate pair at `index`. */
export const unpairedSurrogate = (index: number): InvalidSegment => ({
  _tag: "UnpairedSurrogate",
  index,
})

/** The failure of a text with a character its target refuses at `index`. */
export const forbiddenCharacter = (index: number): InvalidSegment => ({
  _tag: "ForbiddenCharacter",
  index,
})
