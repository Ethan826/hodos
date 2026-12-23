import type { Anchor, Target } from "./target.ts"
import { flow, pipe } from "./flow.ts"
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

/** A Windows drive letter or the two names of a Windows share. */
export type AbsoluteRoot =
  | { readonly kind: "drive"; readonly letter: DriveLetter }
  | { readonly kind: "share"; readonly server: string; readonly share: string }

/** A relative path starts at a directory supplied by the caller. */
export interface NoRoot {
  readonly kind: "relative"
}

/** POSIX and URL each have one absolute root, written with a slash. */
interface SlashRoot {
  readonly kind: "slash"
}

/** The absolute roots that each target admits. */
interface AbsoluteRoots {
  readonly posix: SlashRoot
  readonly win32: AbsoluteRoot
  readonly url: SlashRoot
}

/** The root value depends on both the target and the anchor. */
type RootValue<T extends Target, A extends Anchor> = {
  readonly abs: AbsoluteRoots[T]
  readonly rel: NoRoot
}[A]

/** The Windows root corresponding to the path's anchor. */
export type WindowsRoot<A extends Anchor> = RootValue<"win32", A>

/**
 * The first fault in a share root. A server fault takes precedence over a
 * share name fault, which contains its name admission reason. Neither
 * contains the supplied text.
 */
export type InvalidShare = TaggedUnion<{
  InvalidServer: object
  InvalidShareName: { reason: InvalidSegment<"win32"> }
}>

/**
 * A starting location with private data that only this module can build.
 * Given `start: Start<"win32", "abs">`, `out T` lets the caller use a
 * Windows start where a start of any target is accepted.
 *
 * ```ts
 * const targetStart: Start<Target, "abs"> = start
 * ```
 *
 * `out A` lets the caller use an absolute start where either absolute or
 * relative is accepted.
 *
 * ```ts
 * const anchorStart: Start<"win32", Anchor> = start
 * ```
 *
 * Readers such as `startWords` need both freedoms to inspect any start.
 *
 * TypeScript infers these directions from the fields, so the annotations
 * state and check the intent.
 */
export interface Start<out T extends Target, out A extends Anchor> {
  readonly [location]: {
    readonly target: T
    readonly anchor: A
    readonly root: RootValue<T, A>
  }
}

/** The private key of an admitted starting location. */
const location: unique symbol = Symbol("hodos/Start")

/** An empty word denotes the leading separator of an absolute start. */
const emptyWord = ""

/** The absence of root words in a relative start. */
const noWords: ReadonlyArray<string> = /* @__PURE__ */ Object.freeze([])

/** The root words of an absolute POSIX or URL path. */
const slashWords = /* @__PURE__ */ Object.freeze([emptyWord])

/** The root value shared by all relative starts. */
const noRoot: NoRoot = /* @__PURE__ */ Object.freeze({ kind: "relative" })

/** The root value shared by absolute POSIX and URL starts. */
const slashRoot: SlashRoot = /* @__PURE__ */ Object.freeze({ kind: "slash" })

/** Each target with a single absolute root admits the slash root. */
const slashRoots: Pick<AbsoluteRoots, "posix" | "url"> = {
  posix: slashRoot, url: slashRoot,
}

/**
 * Accepts exactly one ASCII capital letter from `A` through `Z` (`C`).
 * Refuses lowercase letters, digits and multiple letters (`c`, `1`, `CC`).
 */
const driveLetter = /^[A-Z]$/u

/**
 * A server starts with an ASCII letter or digit, then zero or more ASCII
 * letters, digits, dots, underscores or hyphens. `a-b_1` and `7` pass.
 * `.server`, a space and an empty name fail. Hodos uses this restricted
 * alphabet for server names.
 */
const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u

/**
 * Matches the message channel names `pipe`, `mailslot` and `IPC$` in any
 * ASCII letter case (`PIPE`, `MailSlot` and `ipc$`). `pipes`, `mailslot1`,
 * `mailſlot` and `IPC` do not match.
 * See win32.ts for why these three names cannot be used as share roots.
 * @see Microsoft, IPC$ share and null session behavior in Windows
 * https://support.microsoft.com/help/3034016
 */
const channel =
  /^(?:[pP][iI][pP][eE]|[mM][aA][iI][lL][sS][lL][oO][tT]|[iI][pP][cC]\$)$/u

/** A relative start has no root words. */
export const relativeStart = <T extends Target>(target: T): Start<T, "rel"> =>
  seal(target, "rel", noRoot)

/** POSIX and URL paths each have exactly one absolute start. */
export const singleRoot = <T extends Exclude<Target, "win32">>(
  target: T,
): Start<T, "abs"> => seal(target, "abs", slashRoots[target])

/** Whether a text is a single capital ASCII drive letter. */
export const isDriveLetter = (text: string): text is DriveLetter =>
  driveLetter.test(text)

/** A fully qualified Windows drive. */
export const driveStart = (letter: DriveLetter): Start<"win32", "abs"> =>
  seal("win32", "abs", Object.freeze({ kind: "drive", letter }))

/**
 * Checks the server and share names and makes their starting location.
 * A server failure skips the share check.
 */
export const shareStart = (
  server: string, name: string,
): Result<Start<"win32", "abs">, InvalidShare> => {
  const finishShare = (make: (name: string) => Start<"win32", "abs">) =>
    pipe(name, admitShare, map(make))
  return pipe(server, admitServer, flatMap(flow(shareAt, finishShare)))
}

/** The target of a starting location. */
export const startTarget = <T extends Target>(
  start: Start<T, Anchor>,
): T => start[location].target

/** Whether the beginning is absolute or relative. */
export const startAnchor = <A extends Anchor>(
  start: Start<Target, A>,
): A => start[location].anchor

/** The admitted root value, with the target and anchor retained in its type. */
export const startRoot = <T extends Target, A extends Anchor>(
  start: Start<T, A>,
): RootValue<T, A> => start[location].root

/** The root words, used by the canonical renderer and equality. */
export const startWords = (
  start: Start<Target, Anchor>,
): ReadonlyArray<string> => {
  const root = startRoot(start)
  switch (root.kind) {
    case "relative": return noWords
    case "slash": return slashWords
    case "drive": return Object.freeze([root.letter + ":"])
    case "share": return Object.freeze([emptyWord, emptyWord,
      root.server, root.share])
  }
}

/** Seals a location made by one of the constructors above. */
const seal = <T extends Target, A extends Anchor>(
  target: T, anchor: A, root: RootValue<NoInfer<T>, NoInfer<A>>,
): Start<T, A> => Object.freeze({
  [location]: Object.freeze({ target, anchor, root }),
})

/** Makes the root after both names have passed admission. */
const shareAt = (server: string) => (name: string): Start<"win32", "abs"> =>
  seal("win32", "abs", Object.freeze({ kind: "share", server, share: name }))

/** Only ASCII server spellings starting with a letter or digit are legal. */
const admitServer = (text: string): Result<string, InvalidShare> =>
  serverName.test(text) ? succeed(text) : fail({ _tag: "InvalidServer" })

/** Only whole ASCII channel names are refused in addition to name rules. */
const refuseChannel = (text: string): Result<string, InvalidSegment<"win32">> =>
  channel.test(text) ? fail(reservedName()) : succeed(text)

/**
 * Checks the ordinary Windows name rules, then refuses the message channel
 * names. Wraps a failure with the information that it occurred in the share.
 */
const admitShare = (text: string): Result<string, InvalidShare> =>
  pipe(text, segment, map(textOf), flatMap(refuseChannel),
    mapError(invalidShareName))

/** A failure of the share name, without storing the input. */
const invalidShareName = (reason: InvalidSegment<"win32">): InvalidShare => ({
  _tag: "InvalidShareName", reason,
})
