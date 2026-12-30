import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Conversion } from "../../test/facade/code-pages.fixtures.ts";
import { conversions } from "../../test/facade/code-pages.fixtures.ts";
import { signConversions } from "./code-page-signs.fixtures.ts";

const script = fileURLToPath(
  new URL("./windows-code-pages.ps1", import.meta.url),
);

/** One line for each page and character, as the script prints it. */
export const expectedLines = (): ReadonlyArray<string> =>
  [...conversions, ...signConversions].flatMap(linesForConversion);

/** What Windows answers: its code pages, and the characters it replaces. */
export const observeCodePages = () => {
  const result = spawnSync(
    "pwsh",
    ["-NoProfile", "-NonInteractive", "-File", script],
    { encoding: "utf8" },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const lines = result.stdout.trim().split(/\r?\n/u);
  const isPage = (line: string) => line.startsWith("page ");
  const isReplacement = (line: string) => !isPage(line);
  return {
    pages: lines.filter(isPage),
    replaced: lines.filter(isReplacement),
  };
};

const linesForConversion = ({ character, result, pages }: Conversion) => {
  const formatForPage = (page: number) =>
    [page, character.charCodeAt(0), result.charCodeAt(0)].join(" ");
  return pages.map(formatForPage);
};
