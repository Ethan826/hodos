import type { InvalidSegment } from "./invalid-segment.ts"
import { reservedName } from "./invalid-segment.ts"
import type { Option } from "./option.ts"
import { liftPredicate } from "./option.ts"
import type { Result } from "./result.ts"
import { all, fromOption, map, mapError } from "./result.ts"
import type { Names } from "./segment-rules.ts"
import { refuseMatch } from "./segment-rules.ts"
import { admit, textOf } from "./segment.ts"
import type { TaggedUnion } from "./tagged.ts"
import { names } from "./win32-names.ts"

/** The letter of a drive. Hodos writes it as a capital. */
export type DriveLetter =
  | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M"
  | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"

/** Why a server and a share do not name a Windows root. */
export type InvalidShare = TaggedUnion<{
  InvalidServer: object
  InvalidShareName: { reason: InvalidSegment<"win32"> }
}>

/** The two empty words that the separators before a server divide. */
const beforeServer = ["", ""]

/**
 * An ASCII host name. It starts with a letter or a digit, so the device
 * servers `.` and `?` are refused.
 */
const serverName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u

/** The shares that are channels between programs and hold no files. */
const channel = /^(?:pipe|mailslot)$/iu

/** The rules for the name of a share. */
const shareNames: Names<"win32"> = {
  target: "win32",
  rules: [...names.rules, /* @__PURE__ */ refuseMatch(channel, reservedName)],
}

/** The root words of a share, such as `\\server\docs\`. */
export const shareRoot = (
  server: string,
  share: string,
): Result<ReadonlyArray<string>, InvalidShare> => {
  const rootOf = (words: ReadonlyArray<string>) => [...beforeServer, ...words]
  return map(rootOf)(all([admitServer(server), admitShare(share)]))
}

/** Checks the name of a server. */
const admitServer = (server: string): Result<string, InvalidShare> =>
  fromOption(invalidServer)(validServer(server))

/** Checks the name of a share. */
const admitShare = (share: string): Result<string, InvalidShare> =>
  mapError(invalidShareName)(map(textOf<"win32">)(admit(shareNames)(share)))

/** The failure of a server name. */
const invalidServer = (): InvalidShare => ({ _tag: "InvalidServer" })

/** The failure of a share name. */
const invalidShareName = (reason: InvalidSegment<"win32">): InvalidShare => ({
  _tag: "InvalidShareName",
  reason,
})

/** Whether a text is an ASCII host name. */
const isServer = (text: string): text is string => serverName.test(text)

/** Keeps a text that is an ASCII host name. */
const validServer: (text: string) => Option<string> =
  /* @__PURE__ */ liftPredicate(isServer)
