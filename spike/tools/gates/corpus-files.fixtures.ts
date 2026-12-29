import type { Library } from "./corpus-answers.fixtures.ts";
import { answerLine } from "./corpus-answers.fixtures.ts";
import { quote } from "./corpus-lines.fixtures.ts";
import type { Sweep } from "./corpus-texts.fixtures.ts";
import { sweeps, texts, unicodeSweeps } from "./corpus-texts.fixtures.ts";

/** The folder of the recorded answers, from the root of the repository. */
export const corpusFolder = "tools/gates/runtime-corpus";

/** The answers that every runtime has to give. */
const sharedFile = "every-runtime.txt";

/** The answers that depend on the Unicode version, such as `16.0`. */
const unicodeFile = (version: string): string => `unicode-${version}.txt`;

/** A file of the corpus, as the runtime answers now. */
export interface CorpusFile {
  readonly name: string;
  readonly content: string;
}

const radix = 16;
const hexOf = (point: number): string => point.toString(radix);
const widest = 100;

/** Puts words on indented lines of at most `widest` characters, if they fit. */
const wrap = (words: ReadonlyArray<string>): string => {
  const lines: Array<string> = [];
  for (const word of words) {
    const line = lines.at(-1);
    const isFull = line === undefined || line.length + word.length + 1 > widest;
    if (isFull) lines.push("  " + word);
    else lines[lines.length - 1] = line + " " + word;
  }
  return lines.join("\n");
};

/** Groups members by answer, keeping their order within each group. */
const groupBy = <Item>(
  items: ReadonlyArray<Item>,
  answerTo: (item: Item) => string,
): ReadonlyArray<readonly [answer: string, items: ReadonlyArray<Item>]> => {
  const groups = new Map<string, Array<Item>>();
  for (const item of items) {
    const answer = answerTo(item);
    const group = groups.get(answer);
    if (group === undefined) groups.set(answer, [item]);
    else group.push(item);
  }
  return [...groups];
};

/**
 * Writes consecutive members of the sweep as a range, such as `0-1f`.
 * A range can span code points that the sweep does not ask about.
 */
const rangesOf = (
  members: ReadonlyArray<number>,
  points: ReadonlyArray<number>,
): ReadonlyArray<string> => {
  type Run = [first: number, last: number];
  const runs: Array<Run> = [];
  for (const point of members) {
    const run = runs.at(-1);
    const before = points[points.indexOf(point) - 1];
    if (run !== undefined && run[1] === before) run[1] = point;
    else runs.push([point, point]);
  }
  const write = ([first, last]: Run) =>
    first === last ? hexOf(first) : `${hexOf(first)}-${hexOf(last)}`;
  return runs.map(write);
};

const place = "{}";

/** The answers to the texts of a sweep, below the frame. */
const sweepSection =
  (library: Library) =>
  ({ frame, points }: Sweep): string => {
    const answerTo = (point: number) => {
      const character = () => String.fromCodePoint(point);
      return answerLine(library, frame.replaceAll(place, character));
    };
    const write = ([answer, members]: readonly [
      string,
      ReadonlyArray<number>,
    ]) => `${answer}\n${wrap(rangesOf(members, points))}`;
    const groups = groupBy(points, answerTo).map(write);
    return [`# ${quote(frame)}`, ...groups].join("\n");
  };

/** The answers to texts that are written in full. */
const textSection = (library: Library, all: ReadonlyArray<string>): string => {
  const answerTo = (text: string) => answerLine(library, text);
  const write = ([answer, members]: readonly [string, ReadonlyArray<string>]) =>
    `${answer}\n${wrap(members.map(quote))}`;
  return ["# texts", ...groupBy(all, answerTo).map(write)].join("\n");
};

const joinSections = (sections: ReadonlyArray<string>): string =>
  sections.join("\n\n") + "\n";

/** Asks the library about every text, on the runtime that runs this. */
export const answersNow = (
  library: Library,
  unicode: string,
): ReadonlyArray<CorpusFile> => {
  const answerSweep = sweepSection(library);
  return [
    {
      name: sharedFile,
      content: joinSections([
        ...sweeps.map(answerSweep),
        textSection(library, texts),
      ]),
    },
    {
      name: unicodeFile(unicode),
      content: joinSections(unicodeSweeps.map(answerSweep)),
    },
  ];
};

const sum = (left: number, right: number) => left + right;
const sizeOf = ({ points }: Sweep) => points.length;
const noTexts = 0;

/** How many texts the corpus has. */
export const corpusSize =
  texts.length + [...sweeps, ...unicodeSweeps].map(sizeOf).reduce(sum, noTexts);

const mostShown = 6;

/** The first lines that only one of two texts has. */
const changedLines = (recorded: string, now: string): ReadonlyArray<string> => {
  const [before, after] = [recorded.split("\n"), now.split("\n")];
  const isGone = (line: string) => !after.includes(line);
  const isNew = (line: string) => !before.includes(line);
  const removed = (line: string) => "- " + line;
  const added = (line: string) => "+ " + line;
  return [
    ...before.filter(isGone).slice(0, mostShown).map(removed),
    ...after.filter(isNew).slice(0, mostShown).map(added),
  ];
};

/**
 * Compares the answers with the recorded files. `read` gives the content of a
 * file in the folder of the corpus, or `undefined` when it is not there. A
 * report on a missing file names the command that records it.
 */
export const checkCorpus = (
  files: ReadonlyArray<CorpusFile>,
  read: (name: string) => string | undefined,
  recordCommand: string,
): ReadonlyArray<string> => {
  const check = ({ name, content }: CorpusFile): ReadonlyArray<string> => {
    const recorded = read(name);
    if (recorded === undefined) {
      return [`${name} is missing. Record it: ${recordCommand}`];
    }
    if (recorded === content) return [];
    return [`${name} has other answers:`, ...changedLines(recorded, content)];
  };
  return files.flatMap(check);
};
