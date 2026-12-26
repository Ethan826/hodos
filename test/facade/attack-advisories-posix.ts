import { asked, at, both, cited, dot, empty, reads } from "./attack-answers.ts";
import {
  onlyWindowsMeaning,
  ordinaryText,
  sameFile,
} from "./attack-reasons.ts";
import type { Advisory, Group, PathAttack } from "./attack-types.ts";

const entry = asked<"posix">("rel", "file");
const folder = asked<"posix">("rel", "dir");

/** A drive-relative link target in a tar archive. */
const linkTargets: ReadonlyArray<Advisory> = [
  "CVE-2026-29786",
  "CVE-2026-31802",
];

/** The name of a stream after the name of a file. */
const streamSuffix: ReadonlyArray<Advisory> = [
  "CVE-2026-53571",
  "CVE-2024-12217",
];

/** POSIX texts from advisories of 2023 to 2026. */
export const posixAdvisories: ReadonlyArray<Group<PathAttack<"posix">>> = [
  {
    family: "climbing out",
    attacks: [
      cited(
        ["CVE-2026-140244"],
        entry(
          "up after a link in the archive",
          "s1/../secret.txt",
          both(at(1, dot(".."))),
        ),
      ),
      cited(
        ["CVE-2026-55699"],
        entry("up after a scope", "@scope/..", both(at(1, dot("..")))),
      ),
    ],
  },
  {
    family: "climbing that survives a filter",
    attacks: [
      cited(
        ["CVE-2026-54545"],
        folder("what a filter turns into a climb", "....//", {
          strict: at(1, empty),
          lenient: reads(["...."], "..../", onlyWindowsMeaning),
        }),
      ),
    ],
  },
  {
    family: "archive entries",
    attacks: [
      cited(
        ["CVE-2026-140245"],
        entry("a dot name at the end", "x/.", both(at(1, dot(".")))),
      ),
      cited(
        linkTargets,
        entry(
          "a link target up from a drive",
          "C:../target.txt",
          both(
            reads(
              ["C:..", "target.txt"],
              "C:../target.txt",
              onlyWindowsMeaning,
            ),
          ),
        ),
      ),
      cited(
        linkTargets,
        entry(
          "a link target far up from a drive",
          "C:../../../target.txt",
          both(at(1, dot(".."))),
        ),
      ),
    ],
  },
  {
    family: "a name moved to another system",
    attacks: [
      cited(
        ["CVE-2026-140246"],
        entry(
          "a backslash and a climb",
          "A\\B/../../SENTINEL.txt",
          both(at(1, dot(".."))),
        ),
      ),
      cited(
        ["CVE-2026-33949"],
        entry(
          "a climb written with backslashes",
          "x\\..\\..\\..\\package.json",
          both(
            reads(
              ["x\\..\\..\\..\\package.json"],
              "x\\..\\..\\..\\package.json",
              onlyWindowsMeaning,
            ),
          ),
        ),
      ),
    ],
  },
  {
    family: "a final line break",
    attacks: [
      cited(
        ["CVE-2025-48384"],
        entry(
          "a return at the end",
          "sub\r",
          both(reads(["sub\r"], "sub\r", ordinaryText)),
        ),
      ),
    ],
  },
  {
    family: "log and terminal control",
    attacks: [
      cited(
        ["CVE-2026-140238"],
        entry(
          "a second record after a new line",
          "\u00e9\n21 path=package.json\n",
          both(
            reads(
              ["\u00e9\n21 path=package.json\n"],
              "\u00e9\n21 path=package.json\n",
              ordinaryText,
            ),
          ),
        ),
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
          both(reads([".env::$DATA"], ".env::$DATA", onlyWindowsMeaning)),
        ),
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
          both(reads(["bucket++."], "bucket++.", onlyWindowsMeaning)),
        ),
      ),
    ],
  },
  {
    family: "letter case and Unicode form",
    attacks: [
      cited(
        ["CVE-2026-23950"],
        entry(
          "two letters s",
          "collision_ss",
          both(reads(["collision_ss"], "collision_ss", sameFile)),
        ),
      ),
      cited(
        ["CVE-2026-23950"],
        entry(
          "a sharp s in place of them",
          "collision_\u00df",
          both(reads(["collision_\u00df"], "collision_\u00df", sameFile)),
        ),
      ),
    ],
  },
];
