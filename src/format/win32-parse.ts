import type { InvalidPath } from "../domain/invalid-path.ts"
import { invalidRoot } from "../domain/invalid-path.ts"
import { fromNullishOr, match } from "../domain/option.ts"
import type { Result } from "../domain/result.ts"
import { fail, flatMap, map, mapError, succeed } from "../domain/result.ts"
import type { DriveLetter, Start } from "../domain/start.ts"
import {
  driveStart, isDriveLetter, relativeStart, shareStart,
} from "../domain/start.ts"
import { segment } from "../domain/win32-names.ts"
import type { Located, Reader } from "./parse.ts"
import { capture, parseWith } from "./parse.ts"
import {
  alternateSeparator, drivePrefix, sharePrefix, spelling,
} from "./win32-syntax.ts"

/** The target recognized by this reader. */
type Windows = "win32"

/** The first root fault or an admitted start and its remaining text. */
type Location = Result<Located<Windows>, InvalidPath<Windows>>

/** A complete share root and the remaining text. */
const shareThenRest = /^\\\\([^\\]+)\\([^\\]+)\\([^]*)$/u

/** A drive-qualified path, even if the letter or separator is invalid. */
const driveQualified = /* @__PURE__ */ new RegExp(`^${drivePrefix}`, "u")

/** The canonical drive prefix occupies three UTF-16 units. */
const driveRootLength = 3

/** Capture position of the server in a share root. */
const serverCapture = 1

/** Capture position of the share name in a share root. */
const shareCapture = 2

/** Capture position of the text following a share root. */
const restCapture = 3

/**
 * Reads exactly the canonical Windows texts that `win32.render` writes,
 * with backslashes and capital drive letters. Fully qualified drive and
 * share roots and relative paths are supported. The caller states the
 * anchor and endpoint and receives a path of that type on success, or the
 * first root, anchor, endpoint or name failure.
 */
export const parse: Reader<Windows> = (anchor, endpoint, text) =>
  parseWith<Windows>({ spelling, segment, locate })(anchor, endpoint, text)

/** Distinguishes a drive, share, unsupported root and relative location. */
const locate = (text: string): Location => {
  if (driveQualified.test(text)) return locateDrive(text)
  if (text.startsWith(sharePrefix)) return locateShare(text)
  if (text.startsWith(spelling.separator)
    || text.startsWith(alternateSeparator)) return fail(invalidRoot())
  return succeed({ start: relativeStart("win32"), rest: text })
}

/** Only a capital drive followed by its separator is fully qualified. */
const locateDrive = (text: string): Location => {
  const letter = text.charAt(0)
  return isDriveLetter(letter)
    && text.charAt(driveRootLength - 1) === spelling.separator
    ? locatedDrive(letter, text)
    : fail(invalidRoot())
}

/** The canonical drive and the text after its separator. */
const locatedDrive = (letter: DriveLetter, text: string): Location =>
  succeed({ start: driveStart(letter), rest: text.slice(driveRootLength) })

/** A complete share must have a legal server and share name. */
const locateShare = (text: string): Location =>
  match({ onNone: rootFailure, onSome: admitMatch })(
    fromNullishOr(shareThenRest.exec(text)),
  )

/** The missing or malformed share root failure. */
const rootFailure = (): Location => fail(invalidRoot())

/** Reads all three required captures without inventing missing values. */
const admitMatch = (found: RegExpExecArray): Location => {
  const withServer = (server: string) => flatMap(withShare(server))(
    capture<Windows>(found, shareCapture, invalidRoot),
  )
  const withShare = (server: string) => (share: string) =>
    flatMap(withStart(server, share))(
      capture<Windows>(found, restCapture, invalidRoot),
    )
  return flatMap(withServer)(
    capture<Windows>(found, serverCapture, invalidRoot),
  )
}

/** Admits the share through Domain and retains the rest for name admission. */
const withStart = (server: string, share: string) =>
  (rest: string): Location => {
    const located = (start: Start<Windows, "abs">) => ({ start, rest })
    return map(located)(mapError(invalidRoot)(shareStart(server, share)))
  }
