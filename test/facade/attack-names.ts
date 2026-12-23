import {
  accepted, dot, empty, everywhere, forbidden, half, named, onlyWindows,
  reserved, trailing,
} from "./attack-answers.ts"
import {
  decodedOnce, escapedInUrl, onlyWindowsMeaning, ordinaryText, sameFile,
} from "./attack-reasons.ts"
import type { Group, NameAttack } from "./attack-types.ts"

/** An ordinary name except on Windows, which refuses it so. */
const windowsRefuses = (
  attack: string, text: string,
  answer: Parameters<typeof onlyWindows>[0],
) => named(attack, text, onlyWindows(answer, onlyWindowsMeaning))

/** A backslash separates names on Windows and in lenient URL readers. */
const backslashAt = (index: number) => ({
  posix: accepted(onlyWindowsMeaning),
  win32: forbidden(index), url: forbidden(index),
})

/** Names that could name another place, device or stream. */
export const placeNames: ReadonlyArray<Group<NameAttack>> = [
  { family: "climbing out", attacks: [
    named("the directory above", "..", everywhere(dot(".."))),
    named("the directory itself", ".", everywhere(dot("."))),
    named("a slash inside", "../x", everywhere(forbidden(2))),
    named("a backslash inside", "..\\x", backslashAt(2)),
  ] },
  { family: "climbing that survives a filter", attacks: [
    windowsRefuses("three dots", "...", trailing(0)),
    windowsRefuses("four dots", "....", trailing(0)),
  ] },
  { family: "encoded climbing", attacks: [
    named("escapes in a decoded name", "%2e%2e",
      everywhere(accepted(decodedOnce))),
    named("an escaped slash in a decoded name", "..%2f",
      everywhere(accepted(decodedOnce))),
  ] },
  { family: "double encoding", attacks: [
    named("escapes of escapes", "%252e%252e",
      everywhere(accepted(decodedOnce))),
  ] },
  { family: "another way to write a path", attacks: [
    named("no characters", "", everywhere(empty)),
  ] },
  { family: "an ending that Windows removes", attacks: [
    windowsRefuses("a dot at the end", "a.php.", trailing(5)),
    windowsRefuses("a space at the end", "a.php ", trailing(5)),
    windowsRefuses("two dots and a space", ".. ", trailing(0)),
    windowsRefuses("a dot, a space and a dot", ". .", trailing(0)),
    windowsRefuses("dots and spaces at the end", "a.php. . ", trailing(5)),
  ] },
  { family: "a location without its slash", attacks: [
    windowsRefuses("a folder name and two dots", "static..", trailing(6)),
  ] },
  { family: "path parameters", attacks: [
    named("two dots and a semicolon", "..;",
      everywhere(accepted(escapedInUrl))),
    named("two dots and a parameter", "..;a=b",
      everywhere(accepted(escapedInUrl))),
  ] },
  { family: "NUL", attacks: [
    named("a second ending after NUL", "a.php\0.png",
      everywhere(forbidden(5))),
    named("NUL at the end", "..\0", everywhere(forbidden(2))),
  ] },
  { family: "half a character", attacks: [
    named("the first half alone", "a\ud800", everywhere(half(1))),
    named("the second half alone", "\udc00a", everywhere(half(0))),
  ] },
  { family: "drive-relative entries", attacks: [
    windowsRefuses("a drive as a name", "C:", forbidden(1)),
    windowsRefuses("a drive and a file", "C:x", forbidden(1)),
  ] },
  { family: "devices", attacks: [
    windowsRefuses("NUL", "NUL", reserved),
    windowsRefuses("NUL with an ending", "nul.txt", reserved),
    windowsRefuses("NUL, a space and an ending", "NUL .txt", reserved),
    windowsRefuses("NUL and a colon", "NUL:", forbidden(3)),
    windowsRefuses("the console", "CON", reserved),
    windowsRefuses("the console's input", "CONIN$", reserved),
    windowsRefuses("the console's output", "conout$", reserved),
    windowsRefuses("the printer", "PRN", reserved),
    windowsRefuses("the auxiliary port", "aux.h", reserved),
    windowsRefuses("a serial port", "COM1", reserved),
    windowsRefuses("a serial port, superscript", "COM\u00b9", reserved),
    windowsRefuses("a printer port", "lpt9.log", reserved),
  ] },
  { family: "streams", attacks: [
    windowsRefuses("a named stream", "a.txt:b", forbidden(5)),
    windowsRefuses("the main stream", "a.php::$DATA", forbidden(5)),
    windowsRefuses("a directory's stream", ".git::$INDEX_ALLOCATION",
      forbidden(4)),
    windowsRefuses("a directory's named stream",
      "admin:$I30:$INDEX_ALLOCATION", forbidden(5)),
  ] },
  { family: "macOS forks", attacks: [
    named("the fork directory", "..namedfork",
      everywhere(accepted(ordinaryText))),
  ] },
  { family: "NTFS internal names", attacks: [
    windowsRefuses("the index attribute", ":$i30:$bitmap", forbidden(0)),
    named("the master file table", "$MFT",
      everywhere(accepted(ordinaryText))),
  ] },
  { family: "message channels as shares", attacks: [
    named("IPC$ as a file name", "IPC$", everywhere(accepted({
      why: "it is a channel only where a share name stands",
      instead: "win32.share and the readers refuse it as a share",
    }))),
  ] },
  { family: "short names", attacks: [
    named("a program folder", "PROGRA~1", everywhere(accepted(sameFile))),
    named("the Git folder", "git~1", everywhere(accepted(sameFile))),
    named("a hidden ending", "WEB~1.CON", everywhere(accepted(sameFile))),
  ] },
  { family: "letter case and Unicode form", attacks: [
    named("capital letters", ".GIT", everywhere(accepted(sameFile))),
    named("one character", "\u00e9", everywhere(accepted(sameFile))),
    named("a letter and an accent", "e\u0301",
      everywhere(accepted(sameFile))),
    named("a sharp s", "stra\u00dfe", everywhere(accepted(sameFile))),
    named("the kelvin sign", "\u212aey", everywhere(accepted(sameFile))),
    named("the long s", "pa\u017fswd", everywhere(accepted(sameFile))),
  ] },
  { family: "a name moved to another system", attacks: [
    named("climbing in one POSIX name", "a\\..\\..\\b", backslashAt(1)),
  ] },
]
