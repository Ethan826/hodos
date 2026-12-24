import assert from "node:assert/strict";
import { test } from "node:test";
import type { Anchor, Endpoint, Target } from "../../src/facade/index.ts";
import type { Outcome, Reading } from "./attack-readers.ts";
import {
  readPosixPath,
  readPosixNativePath,
  readUrlName,
  readUrlPath,
  readWin32Path,
  readWindowsNativePath,
} from "./attack-readers.ts";
import { posixNativeAttacks } from "./attack-native-paths.ts";
import type { Group, PathAttack } from "./attack-types.ts";
import { attacks } from "./attacks.ts";

type PathReadings<T extends Target> = (
  anchor: Anchor,
  endpoint: Endpoint<T>,
  text: string,
) => Readonly<Record<"strict" | "lenient", ReadonlyArray<Reading>>>;

const anchors: ReadonlyArray<Anchor> = ["abs", "rel"];

/**
 * Whether a text is refused for itself. Only a wrong start or end states
 * what the caller expected, and another request can admit such a text.
 */
const hasOwnFault = (outcome: Outcome) =>
  "refused" in outcome && !("expected" in outcome.refused);

/**
 * Asks for every start and end of a text that is refused for itself. The
 * lenient readers of file paths change a text to suit the end asked for. A
 * URL reader does not, so its texts have one start and one end only.
 */
const checkEveryRequest = <T extends Target>(
  read: PathReadings<T>,
  endpoints: ReadonlyArray<Endpoint<T>>,
  groups: ReadonlyArray<Group<PathAttack<T>>>,
) => {
  const checks: Array<{
    readonly outcome: Outcome;
    readonly description: string;
  }> = [];
  for (const { anchor, endpoint, text } of groups.flatMap(rowsOf)) {
    for (const reader of ["strict", "lenient"] as const) {
      for (const first of read(anchor, endpoint, text)[reader]) {
        if (hasOwnFault(first.outcome)) {
          for (const start of anchors) {
            for (const end of endpoints) {
              for (const { reader: name, outcome } of read(start, end, text)[
                reader
              ]) {
                checks.push({
                  outcome,
                  description:
                    `${name} accepts `
                    + JSON.stringify([start, end, text, outcome]),
                });
              }
            }
          }
        }
      }
    }
  }
  assert.ok(checks.length > 0);
  for (const { outcome, description } of checks) {
    assert.ok("refused" in outcome, description);
  }
};

const rowsOf = <Attack>(group: Group<Attack>) => group.attacks;

await test("no request for a start or end admits a refused POSIX path", () => {
  checkEveryRequest(readPosixPath, ["dir", "file"], attacks.posix);
});

await test("no request for a start or end admits a bad Windows path", () => {
  checkEveryRequest(readWin32Path, ["dir", "file"], attacks.win32);
});

await test("all anchor and end requests refuse bad POSIX native paths", () => {
  checkEveryRequest<"native">(
    readPosixNativePath,
    ["dir", "file"],
    posixNativeAttacks,
  );
});

await test("every anchor and end refuses bad Windows native paths", () => {
  checkEveryRequest<"native">(
    readWindowsNativePath,
    ["dir", "file"],
    attacks.win32,
  );
});

const origin = "https://site.example";
const folder = "/base/";

/** Both readers give the names back from the text that render writes. */
const checkReadBack = (
  anchor: Anchor,
  written: string,
  names: ReadonlyArray<string>,
) => {
  const readings = readUrlPath(anchor, "noTrailingSlash", written);
  for (const { reader, outcome } of Object.values(readings).flat()) {
    assert.deepEqual(outcome, { names, written }, `${reader} ${written}`);
  }
};

/** Standard URL keeps the site and the folder of a written path. */
const checkStandardUrl = (anchor: Anchor, written: string) => {
  const address = new URL(folder, origin);
  if (anchor === "abs") address.pathname = written;
  const resolved = anchor === "abs" ? address : new URL(written, address);
  assert.equal(resolved.origin, origin, written);
  assert.equal(
    resolved.href,
    origin + (anchor === "abs" ? written : folder + written),
  );
};

await test("an accepted URL name stays one name on the same site", () => {
  for (const { text } of attacks.names.flatMap(rowsOf)) {
    for (const { outcome } of readUrlName(text)) {
      if ("written" in outcome) {
        checkReadBack("rel", outcome.written, [text]);
        checkReadBack("abs", "/" + outcome.written, [text]);
        checkStandardUrl("rel", outcome.written);
        checkStandardUrl("abs", "/" + outcome.written);
      }
    }
  }
});

await test("an accepted URL path stays on the same site and folder", () => {
  for (const { anchor, endpoint, text } of attacks.url.flatMap(rowsOf)) {
    const readings = readUrlPath(anchor, endpoint, text);
    for (const { outcome } of Object.values(readings).flat()) {
      if ("written" in outcome) {
        checkReadBack(anchor, outcome.written, outcome.names);
        checkStandardUrl(anchor, outcome.written);
      }
    }
  }
});
