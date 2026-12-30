import {
  asked,
  at,
  badRoot,
  both,
  cited,
  dot,
  forbidden,
  reads,
  reserved,
  trailing,
} from "./attack-answers.ts";
import { anyServer } from "./attack-reasons.ts";
import type { Advisory, Group, PathAttack } from "./attack-types.ts";

const entry = asked<"win32">("rel", "file");
const whole = asked<"win32">("abs", "file");

/** A drive-relative link target in a tar archive. */
const linkTargets: ReadonlyArray<Advisory> = [
  "CVE-2026-29786",
  "CVE-2026-31802",
];

/** Names of devices that a check let through. */
const deviceNames: ReadonlyArray<Advisory> = [
  "CVE-2023-45284",
  "CVE-2026-21860",
  "CVE-2026-27199",
];

/** The name of a stream after the name of a file. */
const streamSuffix: ReadonlyArray<Advisory> = [
  "CVE-2026-53571",
  "CVE-2024-12217",
];

/** Windows texts from advisories of 2023 to 2026. */
export const win32Advisories: ReadonlyArray<Group<PathAttack<"win32">>> = [
  {
    family: "climbing out",
    attacks: [
      cited(
        ["CVE-2026-33949"],
        entry(
          "up from a folder, three times",
          "x\\..\\..\\..\\package.json",
          both(at(1, dot(".."))),
        ),
      ),
      cited(
        ["CVE-2026-55699"],
        entry("up after a scope", "@scope/..", {
          strict: at(0, forbidden(6)),
          lenient: at(1, dot("..")),
        }),
      ),
    ],
  },
  {
    family: "an ending that Windows removes",
    attacks: [
      cited(
        ["CVE-2026-159144"],
        entry(
          "an upload identifier and a dot",
          "bucket++.",
          both(at(0, trailing(8))),
        ),
      ),
    ],
  },
  {
    family: "drive-relative entries",
    attacks: [
      cited(
        ["CVE-2025-23084"],
        entry("a drive and a name", "C:foo", both(badRoot)),
      ),
      cited(
        ["CVE-2025-23084"],
        entry("another drive alone", "D:", both(badRoot)),
      ),
      cited(
        ["CVE-2025-23084"],
        entry(
          "a drive after a climb from the root",
          "/../C:/Windows",
          both(badRoot),
        ),
      ),
      cited(
        ["CVE-2025-23084"],
        entry(
          "a drive after a climb and a kernel prefix",
          "test/../??/D:/Test",
          { strict: at(0, forbidden(4)), lenient: at(1, dot("..")) },
        ),
      ),
      cited(
        linkTargets,
        entry(
          "a link target up from a drive",
          "C:../target.txt",
          both(badRoot),
        ),
      ),
      cited(
        linkTargets,
        entry(
          "a link target far up from a drive",
          "C:../../../target.txt",
          both(badRoot),
        ),
      ),
    ],
  },
  {
    family: "Windows device roots",
    attacks: [
      cited(
        ["CVE-2023-45283"],
        whole("a kernel path in small letters", "\\??\\c:\\x", both(badRoot)),
      ),
      cited(
        ["CVE-2023-45283"],
        entry("a kernel path as a relative path", "\\??\\c:\\x", both(badRoot)),
      ),
    ],
  },
  {
    family: "a share that leaks a login",
    attacks: [
      cited(
        ["CVE-2024-21413", "CVE-2025-24054"],
        whole(
          "an address, a file and an exclamation mark",
          "\\\\10.10.111.111\\test\\test.rtf!something",
          both(
            reads(
              ["test.rtf!something"],
              "\\\\10.10.111.111\\test\\test.rtf!something",
              anyServer,
            ),
          ),
        ),
      ),
    ],
  },
  {
    family: "devices",
    attacks: [
      cited(
        ["CVE-2025-27210"],
        entry(
          "a device, a colon and a climb",
          "CON:..\\..\\..\\private\\db.conf",
          both(at(0, forbidden(3))),
        ),
      ),
      cited(
        deviceNames,
        entry("a serial port and a space", "COM1 ", both(at(0, trailing(4)))),
      ),
      cited(
        deviceNames,
        entry("the console and a space", "CON ", both(at(0, trailing(3)))),
      ),
      cited(
        deviceNames,
        entry("the console with an ending", "CON.txt", both(at(0, reserved))),
      ),
      cited(
        deviceNames,
        entry(
          "the console with two endings",
          "CON.txt.html",
          both(at(0, reserved)),
        ),
      ),
      cited(
        deviceNames,
        entry("a serial port, superscript", "COM\u00b9", both(at(0, reserved))),
      ),
      cited(
        deviceNames,
        entry(
          "a printer port, superscript",
          "LPT\u00b3",
          both(at(0, reserved)),
        ),
      ),
      cited(
        deviceNames,
        entry("a device after a slash", "example/NUL", {
          strict: at(0, forbidden(7)),
          lenient: at(1, reserved),
        }),
      ),
    ],
  },
  {
    family: "streams",
    attacks: [
      cited(
        streamSuffix,
        entry(
          "the main stream of a denied file",
          ".env::$DATA",
          both(at(0, forbidden(4))),
        ),
      ),
    ],
  },
];
