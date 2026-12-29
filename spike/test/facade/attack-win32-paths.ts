import { win32Advisories } from "./attack-advisories-win32.ts";
import {
  asked,
  at,
  badRoot,
  both,
  dot,
  empty,
  forbidden,
  notAnchor,
  reads,
  reserved,
  trailing,
} from "./attack-answers.ts";
import {
  anyServer,
  decodedOnce,
  lenientSpelling,
  ordinaryText,
  sameFile,
  systemFile,
} from "./attack-reasons.ts";
import type { Group, PathAttack } from "./attack-types.ts";

const entry = asked<"win32">("rel", "file");
const whole = asked<"win32">("abs", "file");

/** Windows texts that try to leave the place the caller meant. */
export const win32Paths: ReadonlyArray<Group<PathAttack<"win32">>> = [
  ...win32Advisories,
  {
    family: "climbing out",
    attacks: [
      entry("up at the start", "..\\..\\x", both(at(0, dot("..")))),
      entry("up in the middle", "a\\..\\b", both(at(1, dot("..")))),
      entry("up with slashes", "a/../b", {
        strict: at(0, forbidden(1)),
        lenient: at(1, dot("..")),
      }),
      entry("up after a dot", ".\\..\\x", {
        strict: at(0, dot(".")),
        lenient: at(0, dot("..")),
      }),
      whole("up from a drive", "C:/a/../b", {
        strict: badRoot,
        lenient: at(1, dot("..")),
      }),
      whole("up after two backslashes", "C:\\a\\\\..\\b", {
        strict: at(1, empty),
        lenient: at(1, dot("..")),
      }),
      whole(
        "up from a share",
        "\\\\server\\docs\\..\\x",
        both(at(0, dot(".."))),
      ),
    ],
  },
  {
    family: "an ending that Windows removes",
    attacks: [
      entry("up and a space", "a\\.. \\b", both(at(1, trailing(0)))),
      entry("a file and a dot", "a.php.", both(at(0, trailing(5)))),
    ],
  },
  {
    family: "archive entries",
    attacks: [
      entry("a whole path", "C:\\Windows\\x", both(notAnchor("rel"))),
      entry("a whole path with slashes", "c:/Windows/x", {
        strict: badRoot,
        lenient: notAnchor("rel"),
      }),
      entry("a drive after a dot", ".\\C:\\x", both(at(0, dot(".")))),
      entry("a file address", "file:///C:/x", both(at(0, forbidden(4)))),
    ],
  },
  {
    family: "drive-relative entries",
    attacks: [
      entry("a drive's current folder", "C:x", both(badRoot)),
      entry("a drive alone", "C:", both(badRoot)),
      entry("up from a drive's current folder", "C:../x", both(badRoot)),
      entry("a drive outside ASCII", "\u00e4:\\x", both(at(0, forbidden(1)))),
      entry("a digit as a drive", "1:\\x", both(at(0, forbidden(1)))),
      entry("the root of the current drive", "\\x", both(badRoot)),
      entry("the same with a slash", "/x", both(badRoot)),
    ],
  },
  {
    family: "Windows device roots",
    attacks: [
      whole("a path without checks", "\\\\?\\C:\\x", both(badRoot)),
      whole("the same with slashes", "//?/C:/x", both(badRoot)),
      whole("a device path", "\\\\.\\C:\\x", both(badRoot)),
      whole("a kernel path", "\\??\\C:\\x", both(badRoot)),
      whole(
        "a share without checks",
        "\\\\?\\UNC\\evil\\docs\\x",
        both(badRoot),
      ),
      whole("a whole disk", "\\\\.\\PhysicalDrive0", both(badRoot)),
      whole(
        "the kernel's root",
        "\\\\?\\GLOBALROOT\\Device\\Mup\\evil\\docs\\x",
        both(badRoot),
      ),
      whole("a pipe of this computer", "//./pipe/x", both(badRoot)),
    ],
  },
  {
    family: "a share that leaks a login",
    attacks: [
      entry(
        "a server as a relative path",
        "\\\\evil.example\\docs\\x",
        both(notAnchor("rel")),
      ),
      entry("the same with slashes", "//evil.example/docs/x", {
        strict: badRoot,
        lenient: notAnchor("rel"),
      }),
      whole(
        "a server as an absolute path",
        "\\\\evil.example\\docs\\x",
        both(reads(["x"], "\\\\evil.example\\docs\\x", anyServer)),
      ),
      whole("a web server's port", "\\\\evil@80\\docs\\x", both(badRoot)),
    ],
  },
  {
    family: "devices",
    attacks: [
      entry("a device in a folder", "a\\NUL", both(at(1, reserved))),
      entry(
        "a device that hides climbing",
        "CON:..\\..\\x",
        both(at(0, forbidden(3))),
      ),
      whole("a device as a folder", "C:\\a\\CON\\..\\x", both(at(1, reserved))),
    ],
  },
  {
    family: "streams",
    attacks: [
      entry(
        "a stream that climbs",
        "ok.txt:..\\..\\x.lnk",
        both(at(0, forbidden(6))),
      ),
    ],
  },
  {
    family: "NTFS internal names",
    attacks: [
      whole(
        "the index attribute",
        "C:\\:$i30:$bitmap",
        both(at(0, forbidden(0))),
      ),
      whole(
        "the master file table",
        "C:\\$MFT\\x",
        both(reads(["$MFT", "x"], "C:\\$MFT\\x", systemFile)),
      ),
    ],
  },
  {
    family: "short names",
    attacks: [
      whole(
        "a program folder",
        "C:\\PROGRA~1\\x",
        both(reads(["PROGRA~1", "x"], "C:\\PROGRA~1\\x", sameFile)),
      ),
    ],
  },
  {
    family: "look-alikes",
    attacks: [
      entry(
        "up in fullwidth dots",
        "a\\\uff0e\uff0e\\b",
        both(
          reads(["a", "\uff0e\uff0e", "b"], "a\\\uff0e\uff0e\\b", ordinaryText),
        ),
      ),
    ],
  },
  {
    family: "wildcards",
    attacks: [entry("any text", "uploads\\a<<", both(at(1, forbidden(1))))],
  },
  {
    family: "NUL",
    attacks: [
      entry(
        "a second ending after NUL",
        "x\\a.php\0.png",
        both(at(1, forbidden(5))),
      ),
    ],
  },
  {
    family: "encoded climbing",
    attacks: [
      entry(
        "escapes in a file path",
        "%2e%2e\\x",
        both(reads(["%2e%2e", "x"], "%2e%2e\\x", decodedOnce)),
      ),
    ],
  },
  {
    family: "another way to write a path",
    attacks: [
      entry("two backslashes inside", "a\\\\b", {
        strict: at(1, empty),
        lenient: reads(["a", "b"], "a\\b", lenientSpelling),
      }),
    ],
  },
];
