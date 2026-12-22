import type { Anchor, Target } from "./target.ts"
import type { InvalidSegment } from "./invalid-segment.ts"
import { reservedName } from "./invalid-segment.ts"
import type { TaggedUnion } from "./tagged.ts"
import type { Result } from "./result.ts"
import { fail, flatMap, map, mapError, succeed } from "./result.ts"
import { textOf } from "./segment.ts"
import { segment } from "./win32-names.ts"

/** A single capital ASCII drive letter. */
export type DriveLetter =
  | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M"
  | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"

/**
 * The first fault in a share root. A server fault takes precedence over a
 * share name fault, which contains its name admission reason. Neither
 * contains the supplied text.
 */
export type InvalidShare = TaggedUnion<{
  InvalidServer: object
  InvalidShareName: { reason: InvalidSegment<"win32"> }
}>

/** A sealed starting location. Only this module can pair roots and anchors. */
export interface Start<out T extends Target, out A extends Anchor> {
  readonly [location]: {
    readonly target: T
    readonly anchor: A
    readonly words: ReadonlyArray<string>
  }
}

/** The private key of an admitted starting location. */
const location: unique symbol = Symbol("hodos/Start")

/** An empty word denotes the leading separator of an absolute start. */
const emptyWord = ""

/** The absence of root words in a relative start. */
const noWords: ReadonlyArray<string> = /* @__PURE__ */ Object.freeze([])

/** The root words of an absolute POSIX or URL path. */
const singleRootWords = /* @__PURE__ */ Object.freeze([emptyWord])

/** A single capital ASCII letter, as required by ruling 3. */
const driveLetter = /^[A-Z]$/u

/** The server alphabet and its required initial letter or digit (ruling 4). */
const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u

/** Whole channel names, with only ASCII case alternatives (ruling 4). */
const channel = /^(?:[pP][iI][pP][eE]|[mM][aA][iI][lL][sS][lL][oO][tT])$/u

/** A relative start has no root words. */
export const relativeStart = <T extends Target>(target: T): Start<T, "rel"> =>
  seal(target, "rel", noWords)

/** POSIX and URL paths each have exactly one absolute start. */
export const singleRoot = <T extends Exclude<Target, "win32">>(
  target: T,
): Start<T, "abs"> => seal(target, "abs", singleRootWords)

/** Whether a text is a single capital ASCII drive letter. */
export const isDriveLetter = (text: string): text is DriveLetter =>
  driveLetter.test(text)

/** A fully qualified Windows drive. */
export const driveStart = (letter: DriveLetter): Start<"win32", "abs"> =>
  seal("win32", "abs", [letter + ":"])

/** An admitted Windows share. Server failure precedes share failure. */
export const shareStart = (
  server: string, name: string,
): Result<Start<"win32", "abs">, InvalidShare> => {
  const admitName = (validServer: string) =>
    map(shareAt(validServer))(admitShare(name))
  return flatMap(admitName)(admitServer(server))
}

/** The target of a starting location. */
export const startTarget = <T extends Target>(
  start: Start<T, Anchor>,
): T => start[location].target

/** Whether the beginning is absolute or relative. */
export const startAnchor = <A extends Anchor>(
  start: Start<Target, A>,
): A => start[location].anchor

/** The root words, used by the canonical renderer and equality. */
export const startWords = (
  start: Start<Target, Anchor>,
): ReadonlyArray<string> => start[location].words

/** Seals a location made by one of the constructors above. */
const seal = <T extends Target, A extends Anchor>(
  target: T, anchor: A, words: ReadonlyArray<string>,
): Start<T, A> => Object.freeze({
  [location]: Object.freeze({ target, anchor, words: Object.freeze(words) }),
})

/** Makes the root after both names have passed admission. */
const shareAt = (server: string) => (name: string): Start<"win32", "abs"> =>
  seal("win32", "abs", [emptyWord, emptyWord, server, name])

/** Only ASCII server spellings starting with a letter or digit are legal. */
const admitServer = (text: string): Result<string, InvalidShare> =>
  serverName.test(text) ? succeed(text) : fail({ _tag: "InvalidServer" })

/** Only whole ASCII channel names are refused in addition to name rules. */
const refuseChannel = (text: string): Result<string, InvalidSegment<"win32">> =>
  channel.test(text) ? fail(reservedName()) : succeed(text)

/** Checks name faults before channel faults, adding share error context. */
const admitShare = (text: string): Result<string, InvalidShare> =>
  mapError(invalidShareName)(
    flatMap(refuseChannel)(map(textOf<"win32">)(segment(text))),
  )

/** A failure of the share name, without storing the input. */
const invalidShareName = (reason: InvalidSegment<"win32">): InvalidShare => ({
  _tag: "InvalidShareName", reason,
})
