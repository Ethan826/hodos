import type { Anchor, Endpoint, Target } from "../../src/facade/index.ts";
import type { FamilyName } from "./attack-families.ts";
import type { Outcome, Reading } from "./attack-readers.ts";
import {
  readPosixName,
  readPosixNativeName,
  readPosixNativePath,
  readPosixPath,
  readPosixUpload,
  readShare,
  readUrlName,
  readUrlPath,
  readUrlUpload,
  readWin32Name,
  readWindowsNativeName,
  readWindowsNativePath,
  readNativeUpload,
  readExtensions,
  readWin32Path,
  readWin32Upload,
} from "./attack-readers.ts";
import { posixNativeAttacks } from "./attack-native-paths.ts";
import { extensionCases } from "./attack-extensions.ts";
import type {
  Accepted,
  Group,
  NameAttack,
  PathAnswer,
  PathAttack,
  Refused,
  ShareAttack,
} from "./attack-types.ts";
import { attacks } from "./attacks.ts";

/** One function, one attack, the answer it must give and the one it gave. */
export interface Case {
  readonly family: FamilyName;
  readonly row: string;
  readonly reader: string;
  readonly verdict: "refuses" | "accepts";
  readonly expected: Outcome;
  readonly actual: Outcome;
}

type Judge<Attack> = (attack: Attack) => ReadonlyArray<Omit<Case, "family">>;

/** Compares what a function answered with the answer in the table. */
const judged = (
  row: string,
  { reader, outcome }: Reading,
  expected: Outcome,
): Omit<Case, "family"> => ({
  row,
  reader,
  expected,
  actual: outcome,
  verdict: "refused" in expected ? "refuses" : "accepts",
});

/** Gives every case of a group its family. */
const casesIn = <Attack>(
  groups: ReadonlyArray<Group<Attack>>,
  judge: Judge<Attack>,
): ReadonlyArray<Case> => {
  const judgeGroup = ({ family, attacks: rows }: Group<Attack>) => {
    const withFamily = (judgment: Omit<Case, "family">) => ({
      family,
      ...judgment,
    });
    return rows.flatMap(judge).map(withFamily);
  };
  return groups.flatMap(judgeGroup);
};

/** An accepted name is kept exactly. Only a URL is written otherwise. */
const nameOutcome = (
  answer: Refused<object> | Accepted,
  text: string,
  written: string,
): Outcome =>
  "refused" in answer
    ? { refused: answer.refused }
    : { names: [text], written };

/** Runs the name functions of all three targets. */
const judgeName: Judge<NameAttack> = ({
  attack,
  text,
  posix,
  win32,
  url,
  upload,
}) => {
  const row = `${attack} ${JSON.stringify(text)}`;
  const compare = (expected: Outcome) => (reading: Reading) =>
    judged(row, reading, expected);
  const written = "refused" in url ? text : encodeURIComponent(text);
  return [
    ...readPosixName(text).map(compare(nameOutcome(posix, text, text))),
    ...readWin32Name(text).map(compare(nameOutcome(win32, text, text))),
    ...readPosixNativeName(text).map(compare(nameOutcome(win32, text, text))),
    ...readWindowsNativeName(text).map(compare(nameOutcome(win32, text, text))),
    ...readUrlName(text).map(compare(nameOutcome(url, text, written))),
    ...readPosixUpload(text).map(compare(nameOutcome(upload, text, text))),
    ...readWin32Upload(text).map(compare(nameOutcome(upload, text, text))),
    ...readNativeUpload(text).map(compare(nameOutcome(upload, text, text))),
    ...readUrlUpload(text).map(compare(nameOutcome(upload, text, written))),
  ];
};

/** The exact fault or the accepted names and their written spelling. */
const pathOutcome = <T extends Target>(answer: PathAnswer<T>): Outcome =>
  "refused" in answer
    ? { refused: answer.refused }
    : { names: answer.names, written: answer.written };

/** Runs both path readers of one target. */
const judgePath =
  <T extends Target>(
    read: (
      anchor: Anchor,
      endpoint: Endpoint<T>,
      text: string,
    ) => Readonly<Record<"strict" | "lenient", ReadonlyArray<Reading>>>,
  ): Judge<PathAttack<T>> =>
  ({ attack, anchor, endpoint, text, strict, lenient }) => {
    const row = `${attack} ${JSON.stringify([anchor, endpoint, text])}`;
    const readings = read(anchor, endpoint, text);
    return [
      ...readings.strict.map(reading =>
        judged(row, reading, pathOutcome(strict)),
      ),
      ...readings.lenient.map(reading =>
        judged(row, reading, pathOutcome(lenient)),
      ),
    ];
  };

/** A name that follows the share root in a path. */
const inside = "x";

/** Runs the share constructor, and both readers on a path in the share. */
const judgeShare: Judge<ShareAttack> = ({ attack, server, share, answer }) => {
  const root = `\\\\${server}\\${share}\\`;
  const row = `${attack} ${JSON.stringify(root)}`;
  const { strict, lenient } = readWin32Path("abs", "file", root + inside);
  const native = readWindowsNativePath("abs", "file", root + inside);
  const refused = "refused" in answer;
  const inPath: Outcome = refused
    ? { refused: { code: "InvalidRoot" } }
    : { names: [inside], written: root + inside };
  return [
    ...readShare(server, share).map(reading =>
      judged(
        row,
        reading,
        refused ? { refused: answer.refused } : { names: [], written: root },
      ),
    ),
    ...strict.map(reading => judged(row, reading, inPath)),
    ...lenient.map(reading => judged(row, reading, inPath)),
    ...native.strict.map(reading => judged(row, reading, inPath)),
    ...native.lenient.map(reading => judged(row, reading, inPath)),
  ];
};

/** Every attack against every public function that reads its kind of text. */
export const cases: Readonly<
  Record<
    keyof typeof attacks | "posixNative" | "win32Native" | "extensions",
    ReadonlyArray<Case>
  >
> = {
  names: casesIn(attacks.names, judgeName),
  posix: casesIn(attacks.posix, judgePath(readPosixPath)),
  win32: casesIn(attacks.win32, judgePath(readWin32Path)),
  posixNative: casesIn(posixNativeAttacks, judgePath(readPosixNativePath)),
  win32Native: casesIn(
    attacks.win32,
    judgePath<"native">(readWindowsNativePath),
  ),
  url: casesIn(attacks.url, judgePath(readUrlPath)),
  shares: casesIn(attacks.shares, judgeShare),
  extensions: extensionCases.flatMap(({ text, failure }) => {
    const row = "extension " + JSON.stringify(text);
    return readExtensions(text).map(reading => ({
      family: "extension text",
      ...judged(row, reading, { refused: failure }),
    }));
  }),
};
