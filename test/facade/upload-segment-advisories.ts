import type { InvalidUploadSegment } from "../../src/facade/index.ts";

/** A name and its exact refusal, or undefined when it passes. */
export type UploadExample = readonly [
  label: string,
  text: string,
  fault: InvalidUploadSegment | undefined,
];

/** Names from advisories of 2023 to 2026, with their numbers. */
export const uploadAdvisories: ReadonlyArray<UploadExample> = [
  [
    "CVE-2026-159144, a dot at the end",
    "bucket++.",
    { code: "TrailingDotOrSpace", index: 8 },
  ],
  [
    "CVE-2026-55699, a scope and a climb",
    "@scope/..",
    { code: "ForbiddenCharacter", index: 6 },
  ],
  [
    "CVE-2026-54545, what a filter turns into a climb",
    "....//",
    { code: "ForbiddenCharacter", index: 4 },
  ],
  [
    "CVE-2026-140238, a new line",
    "\u00e9\n21 path=package.json\n",
    { code: "ForbiddenCharacter", index: 1 },
  ],
  [
    "CVE-2026-53571, the main stream",
    ".env::$DATA",
    { code: "ForbiddenCharacter", index: 4 },
  ],
  [
    "CVE-2023-45284, a device and a space",
    "COM1 ",
    { code: "TrailingDotOrSpace", index: 4 },
  ],
  [
    "CVE-2026-21860, a device and two endings",
    "CON.txt.html",
    { code: "ReservedName" },
  ],
  ["CVE-2026-23950, two letters s", "collision_ss", undefined],
  ["CVE-2026-23950, a sharp s in place of them", "collision_\u00df", undefined],
  ["CVE-2025-24054, a library file", "x.library-ms", undefined],
  ["a shortcut that Explorer reads", "x.lnk", undefined],
  ["an address that Explorer reads", "x.url", undefined],
  ["a command that Explorer reads", "x.scf", undefined],
  ["a redirection of libraries", "x.local", undefined],
  ["the settings of a folder", "desktop.ini", undefined],
  ["the thumbnails of a folder", "Thumbs.db", undefined],
];
