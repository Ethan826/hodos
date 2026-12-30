import assert from "node:assert/strict";
import { test } from "node:test";
import type { Advisory, Group, NameAttack } from "./attack-types.ts";
import { attacks } from "./attacks.ts";

/** The advisories of 2023 to 2026 whose attack texts are in the tables. */
const published: ReadonlyArray<Advisory> = [
  "CVE-2023-45283",
  "CVE-2023-45284",
  "CVE-2024-12217",
  "CVE-2024-21413",
  "CVE-2024-29180",
  "CVE-2024-38472",
  "CVE-2024-49770",
  "CVE-2025-23084",
  "CVE-2025-24054",
  "CVE-2025-27210",
  "CVE-2025-30208",
  "CVE-2025-31486",
  "CVE-2025-32395",
  "CVE-2025-46565",
  "CVE-2025-48384",
  "CVE-2025-62522",
  "CVE-2026-126210",
  "CVE-2026-126357",
  "CVE-2026-140238",
  "CVE-2026-140244",
  "CVE-2026-140245",
  "CVE-2026-140246",
  "CVE-2026-159144",
  "CVE-2026-21860",
  "CVE-2026-23950",
  "CVE-2026-27199",
  "CVE-2026-28414",
  "CVE-2026-29786",
  "CVE-2026-31802",
  "CVE-2026-33949",
  "CVE-2026-44373",
  "CVE-2026-53571",
  "CVE-2026-54545",
  "CVE-2026-55699",
  "CVE-2026-63478",
  "CVE-2026-7120",
  "GHSA-frvp-7c67-39w9",
];

const rowsOf = <Attack>(group: Group<Attack>) => group.attacks;
const advisoriesOf = ({
  advisories = [],
}: Pick<NameAttack, "advisories">): ReadonlyArray<Advisory> => advisories;

await test("the tables cite each published advisory, and no other", () => {
  const rows = [
    ...attacks.names.flatMap(rowsOf),
    ...attacks.posix.flatMap(rowsOf),
    ...attacks.win32.flatMap(rowsOf),
    ...attacks.url.flatMap(rowsOf),
  ];
  const cited = new Set(rows.flatMap(advisoriesOf));
  assert.deepEqual([...cited].sort(), [...published].sort());
});
