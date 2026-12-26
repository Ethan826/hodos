import {
  accepted,
  everywhere,
  forbidden,
  named,
  onlyWindows,
  uploadRefused,
} from "./attack-answers.ts";
import {
  convertedName,
  laterProgram,
  optionLike,
  ordinaryText,
  personOnly,
  tooLong,
} from "./attack-reasons.ts";
import type {
  Because,
  Group,
  NameAttack,
  UploadAnswer,
} from "./attack-types.ts";

/** Every ordinary name reader accepts the text, for the reason. */
const allAccept =
  (because: Because) => (attack: string, text: string, upload: UploadAnswer) =>
    named(attack, text, everywhere(accepted(because)), upload);

const lookAlike = allAccept(ordinaryText);
const later = allAccept(laterProgram);
const option = allAccept(optionLike);

const converted = allAccept(convertedName);
const lookAlikeName = uploadRefused({ code: "LookAlikeName" });
const leading = uploadRefused({ code: "LeadingCharacter" });
const lookAlikeAt = (index: number) =>
  uploadRefused({ code: "LookAlike", index });
const directionAt = (index: number) =>
  uploadRefused({ code: "DirectionMark", index });
const invisibleAt = (index: number) =>
  uploadRefused({ code: "InvisibleCharacter", index });
const longBy = (bytes: number) => uploadRefused({ code: "NameTooLong", bytes });

/** Windows refuses a character that the others give no meaning. */
const windowsAt = (attack: string, text: string, index: number) => {
  const refusal = forbidden(index);
  return named(attack, text, onlyWindows(refusal, laterProgram), refusal);
};

/** An ASCII control character, which only POSIX accepts. */
const controlAt = (attack: string, text: string, index: number) =>
  named(
    attack,
    text,
    {
      posix: accepted(ordinaryText),
      win32: forbidden(index),
      url: forbidden(index),
    },
    forbidden(index),
  );

/** Longer than the 255 units or bytes of the common file systems. */
const longName = 300;

/** Names that a person, a log or a later program can misread. */
export const textNames: ReadonlyArray<Group<NameAttack>> = [
  {
    family: "look-alikes",
    attacks: [
      lookAlike("a fullwidth slash", "..\uff0fx", lookAlikeName),
      lookAlike("a division slash", "..\u2215x", lookAlikeAt(2)),
      lookAlike("a fraction slash", "..\u2044x", lookAlikeAt(2)),
      lookAlike("a fullwidth backslash", "..\uff3cx", lookAlikeName),
      lookAlike("a set minus", "..\u2216x", lookAlikeAt(2)),
      lookAlike("a yen sign", "..\u00a5x", lookAlikeAt(2)),
      lookAlike("a won sign", "..\u20a9x", lookAlikeAt(2)),
      lookAlike("a two dot leader", "\u2025", lookAlikeName),
      lookAlike("two one dot leaders", "\u2024\u2024", lookAlikeName),
      lookAlike("two fullwidth dots", "\uff0e\uff0e", lookAlikeName),
      converted("a fullwidth colon", "a.txt\uff1ab", accepted(convertedName)),
      converted("a ratio sign", "a.txt\u2236b", accepted(convertedName)),
      lookAlike("a sign that holds a slash", "\u2100", lookAlikeName),
      converted(
        "a fullwidth device",
        "\uff2e\uff35\uff2c",
        accepted(convertedName),
      ),
      converted(
        "a fullwidth quotation mark",
        "a\uff02b",
        accepted(convertedName),
      ),
      lookAlike(
        "a private character for a colon",
        "a.txt\uf03ab",
        uploadRefused({ code: "PrivateCharacter", index: 5 }),
      ),
    ],
  },
  {
    family: "letters that look the same",
    attacks: [
      allAccept(personOnly)(
        "a Cyrillic letter",
        "p\u0430ypal",
        accepted(personOnly),
      ),
    ],
  },
  {
    family: "text that runs backwards",
    attacks: [
      lookAlike("right to left override", "a\u202egpj.exe", directionAt(1)),
      lookAlike("right to left isolate", "a\u2067b\u2069.exe", directionAt(1)),
      lookAlike("a right to left mark", "a\u200fb", directionAt(1)),
    ],
  },
  {
    family: "invisible characters",
    attacks: [
      lookAlike("a joiner in .git", ".g\u200cit", invisibleAt(2)),
      lookAlike("a space without width", "a\u200bb", invisibleAt(1)),
      lookAlike("a byte order mark", "\ufeffa", invisibleAt(0)),
      lookAlike("a filler letter", "a\u3164b", invisibleAt(1)),
      lookAlike("a tag letter", "a\u{e0061}b", invisibleAt(1)),
      lookAlike("a variation selector", "a\ufe0fb", invisibleAt(1)),
      converted(
        "a space that does not break",
        "a.php\u00a0",
        uploadRefused({ code: "WhiteSpace", index: 5 }),
      ),
    ],
  },
  {
    family: "log and terminal control",
    attacks: [
      controlAt("a new line", "a\nb", 1),
      controlAt("a terminal escape", "a\u001b[2Jb", 1),
      controlAt("a backspace", "a\bb", 1),
      named(
        "delete",
        "a\u007fb",
        {
          posix: accepted(ordinaryText),
          win32: accepted(ordinaryText),
          url: forbidden(1),
        },
        forbidden(1),
      ),
      lookAlike("next line", "a\u0085b", forbidden(1)),
      lookAlike("a one character terminal escape", "a\u009b2Jb", forbidden(1)),
      lookAlike("a line separator", "a\u2028b", forbidden(1)),
    ],
  },
  {
    family: "header splitting",
    attacks: [controlAt("a second header", "a\r\nSet-Cookie: b", 1)],
  },
  {
    family: "a final line break",
    attacks: [
      controlAt("a return at the end", "sub\r", 3),
      controlAt("a new line at the end", "a.php\n", 5),
    ],
  },
  {
    family: "read as an option",
    attacks: [
      option("an option", "-rf", leading),
      option(
        "an option that runs a program",
        "--checkpoint-action=exec=sh x.sh",
        leading,
      ),
      option("a soft hyphen", "\u00adrf", invisibleAt(0)),
    ],
  },
  {
    family: "shell expansion",
    attacks: [
      later("a home folder", "~", leading),
      later("a person's home folder", "~root", leading),
      later("a variable", "$HOME", accepted(laterProgram)),
      later("a Windows variable", "%TEMP%", accepted(laterProgram)),
      later("a command", "$(id)", accepted(laterProgram)),
      later("a command in backquotes", "`id`", accepted(laterProgram)),
      later("a second command", "a;id", accepted(laterProgram)),
      windowsAt("a pipe", "a|id", 1),
      windowsAt("a redirection", "a>b", 1),
      windowsAt("a quotation mark", 'a"b', 1),
    ],
  },
  {
    family: "wildcards",
    attacks: [
      windowsAt("any text", "*", 0),
      windowsAt("any character", "a?b", 1),
      windowsAt("any text, for a Windows search", "a<<", 1),
      later("a range", "[a-z]", accepted(laterProgram)),
    ],
  },
  {
    family: "markup",
    attacks: [windowsAt("an element", "<img src=x onerror=alert(1)>", 0)],
  },
  {
    family: "a scheme in a relative URL",
    attacks: [windowsAt("a script", "javascript:alert(1)", 10)],
  },
  {
    family: "names with a meaning elsewhere",
    attacks: [
      later("Git", ".git", leading),
      later("a server's settings", ".htaccess", leading),
      later("IIS settings", "web.config", accepted(laterProgram)),
      later("an application's secrets", ".env", leading),
      later("a Java application", "WEB-INF", accepted(laterProgram)),
      later("the parent of every object", "__proto__", accepted(laterProgram)),
      later("an object's maker", "constructor", accepted(laterProgram)),
    ],
  },
  {
    family: "length",
    attacks: [
      allAccept(tooLong)("a long name", "a".repeat(longName), longBy(300)),
      allAccept(tooLong)(
        "few characters and many bytes",
        "\u0939".repeat(100),
        longBy(300),
      ),
    ],
  },
];
