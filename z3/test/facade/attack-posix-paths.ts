import { posixAdvisories } from "./attack-advisories-posix.ts";
import {
  asked,
  at,
  badRoot,
  both,
  dot,
  empty,
  forbidden,
  notAnchor,
  notEnd,
  reads,
} from "./attack-answers.ts";
import {
  askedForIt,
  decodedOnce,
  laterProgram,
  lenientSpelling,
  onlyWindowsMeaning,
  optionLike,
  ordinaryText,
} from "./attack-reasons.ts";
import type { Group, PathAttack } from "./attack-types.ts";

const entry = asked<"posix">("rel", "file");
const folder = asked<"posix">("rel", "dir");
const whole = asked<"posix">("abs", "file");

/** POSIX texts that try to leave the place the caller meant. */
export const posixPaths: ReadonlyArray<Group<PathAttack<"posix">>> = [
  ...posixAdvisories,
  {
    family: "climbing out",
    attacks: [
      entry("up at the start", "../../x", both(at(0, dot("..")))),
      entry("up in the middle", "a/../b", both(at(1, dot("..")))),
      entry("up after a dot", "./../x", {
        strict: at(0, dot(".")),
        lenient: at(0, dot("..")),
      }),
      entry("up after two slashes", "a//../b", {
        strict: at(1, empty),
        lenient: at(1, dot("..")),
      }),
      folder("up at the end", "a/..", {
        strict: notEnd("dir"),
        lenient: at(1, dot("..")),
      }),
      folder("nothing but up", "..", {
        strict: notEnd("dir"),
        lenient: at(0, dot("..")),
      }),
      whole(
        "up from a root",
        "/srv/app/../../etc/passwd",
        both(at(2, dot(".."))),
      ),
    ],
  },
  {
    family: "climbing that survives a filter",
    attacks: [
      entry("dots that a filter turns into two", "....//....//etc/passwd", {
        strict: at(1, empty),
        lenient: reads(
          ["....", "....", "etc", "passwd"],
          "..../..../etc/passwd",
          {
            why: "four dots are an ordinary name outside Windows",
            instead: "never remove text from a path after it has been read",
          },
        ),
      }),
    ],
  },
  {
    family: "archive entries",
    attacks: [
      entry("a whole path", "/etc/passwd", both(notAnchor("rel"))),
      entry("two slashes", "//etc/passwd", both(badRoot)),
      entry("four slashes", "////home/user/.bashrc", both(badRoot)),
      entry(
        "a Windows path",
        "C:\\x",
        both(reads(["C:\\x"], "C:\\x", onlyWindowsMeaning)),
      ),
      entry(
        "a Windows path with slashes",
        "C:/x",
        both(reads(["C:", "x"], "C:/x", onlyWindowsMeaning)),
      ),
      entry("a file address", "file:///etc/passwd", {
        strict: at(1, empty),
        lenient: reads(["file:", "etc", "passwd"], "file:/etc/passwd", {
          why: "the lenient reader joins slashes, and file: is a legal name",
          instead: "the path stays relative; never pass it to a URL reader",
        }),
      }),
    ],
  },
  {
    family: "a name moved to another system",
    attacks: [
      entry(
        "Windows climbing in one name",
        "a\\..\\..\\b",
        both(reads(["a\\..\\..\\b"], "a\\..\\..\\b", onlyWindowsMeaning)),
      ),
    ],
  },
  {
    family: "encoded climbing",
    attacks: [
      entry(
        "escapes in a file path",
        "%2e%2e/x",
        both(reads(["%2e%2e", "x"], "%2e%2e/x", decodedOnce)),
      ),
    ],
  },
  {
    family: "another way to write a path",
    attacks: [
      whole("two slashes inside", "/a//b", {
        strict: at(1, empty),
        lenient: reads(["a", "b"], "/a/b", lenientSpelling),
      }),
      whole("a dot at the start", "/./x", both(at(0, dot(".")))),
      whole("a dot at the end", "/x/.", both(at(1, dot(".")))),
      entry("many dots", "a/./././b", both(at(1, dot(".")))),
      entry("a slash after a file", "a.php/", both(notEnd("file"))),
    ],
  },
  {
    family: "a sibling with the same beginning",
    attacks: [
      whole(
        "a longer name",
        "/srv/app-evil/x",
        both(
          reads(["srv", "app-evil", "x"], "/srv/app-evil/x", {
            why: "it is an absolute path like any other",
            instead:
              "compare the names of two paths, never their first letters",
          }),
        ),
      ),
    ],
  },
  {
    family: "NUL",
    attacks: [
      entry(
        "a second ending after NUL",
        "x/a.php\0.png",
        both(at(1, forbidden(5))),
      ),
    ],
  },
  {
    family: "macOS forks",
    attacks: [
      entry(
        "a file's data by another name",
        "a.php/..namedfork/data",
        both(
          reads(
            ["a.php", "..namedfork", "data"],
            "a.php/..namedfork/data",
            ordinaryText,
          ),
        ),
      ),
    ],
  },
  {
    family: "special files",
    attacks: [
      whole(
        "the root of this process",
        "/proc/self/root/etc/passwd",
        both(
          reads(
            ["proc", "self", "root", "etc", "passwd"],
            "/proc/self/root/etc/passwd",
            askedForIt,
          ),
        ),
      ),
      whole(
        "an open file",
        "/dev/fd/0",
        both(reads(["dev", "fd", "0"], "/dev/fd/0", askedForIt)),
      ),
    ],
  },
  {
    family: "read as an option",
    attacks: [
      entry("an option", "-rf", both(reads(["-rf"], "-rf", optionLike))),
      entry("an option made safe by a dot", "./-rf", {
        strict: at(0, dot(".")),
        lenient: reads(["-rf"], "-rf", {
          why: "the lenient reader drops the dot, and with it the protection",
          instead: "put -- before the paths of a command",
        }),
      }),
    ],
  },
  {
    family: "shell expansion",
    attacks: [
      entry(
        "a home folder",
        "~/x",
        both(reads(["~", "x"], "~/x", laterProgram)),
      ),
    ],
  },
];
