import {
  accepted, everywhere, forbidden, named, onlyWindows,
} from "./attack-answers.ts"
import {
  laterProgram, optionLike, ordinaryText, personOnly, tooLong,
} from "./attack-reasons.ts"
import type { Because, Group, NameAttack } from "./attack-types.ts"

/** Every target accepts the text, for the reason. */
const allAccept = (because: Because) => (attack: string, text: string) =>
  named(attack, text, everywhere(accepted(because)))

const lookAlike = allAccept(ordinaryText)
const later = allAccept(laterProgram)
const option = allAccept(optionLike)

/** Windows refuses a character that the others give no meaning. */
const windowsAt = (attack: string, text: string, index: number) =>
  named(attack, text, onlyWindows(forbidden(index), laterProgram))

/** An ASCII control character, which only POSIX accepts. */
const controlAt = (attack: string, text: string, index: number) =>
  named(attack, text, { posix: accepted(ordinaryText),
    win32: forbidden(index), url: forbidden(index) })

/** Longer than the 255 units or bytes of the common file systems. */
const longName = 300

/** Names that a person, a log or a later program can misread. */
export const textNames: ReadonlyArray<Group<NameAttack>> = [
  { family: "look-alikes", attacks: [
    lookAlike("a fullwidth slash", "..\uff0fx"),
    lookAlike("a division slash", "..\u2215x"),
    lookAlike("a fraction slash", "..\u2044x"),
    lookAlike("a fullwidth backslash", "..\uff3cx"),
    lookAlike("a set minus", "..\u2216x"),
    lookAlike("a yen sign", "..\u00a5x"),
    lookAlike("a won sign", "..\u20a9x"),
    lookAlike("a two dot leader", "\u2025"),
    lookAlike("two one dot leaders", "\u2024\u2024"),
    lookAlike("two fullwidth dots", "\uff0e\uff0e"),
    lookAlike("a fullwidth colon", "a.txt\uff1ab"),
    lookAlike("a ratio sign", "a.txt\u2236b"),
    lookAlike("a sign that holds a slash", "\u2100"),
    lookAlike("a fullwidth device", "\uff2e\uff35\uff2c"),
    lookAlike("a fullwidth quotation mark", "a\uff02b"),
    lookAlike("a private character for a colon", "a.txt\uf03ab"),
  ] },
  { family: "letters that look the same", attacks: [
    allAccept(personOnly)("a Cyrillic letter", "p\u0430ypal"),
  ] },
  { family: "text that runs backwards", attacks: [
    lookAlike("right to left override", "a\u202egpj.exe"),
    lookAlike("right to left isolate", "a\u2067b\u2069.exe"),
    lookAlike("a right to left mark", "a\u200fb"),
  ] },
  { family: "invisible characters", attacks: [
    lookAlike("a joiner in .git", ".g\u200cit"),
    lookAlike("a space without width", "a\u200bb"),
    lookAlike("a byte order mark", "\ufeffa"),
    lookAlike("a filler letter", "a\u3164b"),
    lookAlike("a tag letter", "a\u{e0061}b"),
    lookAlike("a variation selector", "a\ufe0fb"),
    lookAlike("a space that does not break", "a.php\u00a0"),
  ] },
  { family: "log and terminal control", attacks: [
    controlAt("a new line", "a\nb", 1),
    controlAt("a terminal escape", "a\u001b[2Jb", 1),
    controlAt("a backspace", "a\bb", 1),
    named("delete", "a\u007fb", { posix: accepted(ordinaryText),
      win32: accepted(ordinaryText), url: forbidden(1) }),
    lookAlike("next line", "a\u0085b"),
    lookAlike("a one character terminal escape", "a\u009b2Jb"),
    lookAlike("a line separator", "a\u2028b"),
  ] },
  { family: "header splitting", attacks: [
    controlAt("a second header", "a\r\nSet-Cookie: b", 1),
  ] },
  { family: "a final line break", attacks: [
    controlAt("a return at the end", "sub\r", 3),
    controlAt("a new line at the end", "a.php\n", 5),
  ] },
  { family: "read as an option", attacks: [
    option("an option", "-rf"),
    option("an option that runs a program",
      "--checkpoint-action=exec=sh x.sh"),
    option("a soft hyphen", "\u00adrf"),
  ] },
  { family: "shell expansion", attacks: [
    later("a home folder", "~"),
    later("a person's home folder", "~root"),
    later("a variable", "$HOME"),
    later("a Windows variable", "%TEMP%"),
    later("a command", "$(id)"),
    later("a command in backquotes", "`id`"),
    later("a second command", "a;id"),
    windowsAt("a pipe", "a|id", 1),
    windowsAt("a redirection", "a>b", 1),
    windowsAt("a quotation mark", "a\"b", 1),
  ] },
  { family: "wildcards", attacks: [
    windowsAt("any text", "*", 0),
    windowsAt("any character", "a?b", 1),
    windowsAt("any text, for a Windows search", "a<<", 1),
    later("a range", "[a-z]"),
  ] },
  { family: "markup", attacks: [
    windowsAt("an element", "<img src=x onerror=alert(1)>", 0),
  ] },
  { family: "a scheme in a relative URL", attacks: [
    windowsAt("a script", "javascript:alert(1)", 10),
  ] },
  { family: "names with a meaning elsewhere", attacks: [
    later("Git", ".git"),
    later("a server's settings", ".htaccess"),
    later("IIS settings", "web.config"),
    later("an application's secrets", ".env"),
    later("a Java application", "WEB-INF"),
    later("the parent of every object", "__proto__"),
    later("an object's maker", "constructor"),
  ] },
  { family: "length", attacks: [
    allAccept(tooLong)("a long name", "a".repeat(longName)),
    allAccept(tooLong)("few characters and many bytes",
      "\u0939".repeat(100)),
  ] },
]
