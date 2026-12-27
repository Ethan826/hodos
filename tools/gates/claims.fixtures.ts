import { posix } from "node:path";
import { Schema } from "effect";
import { sentencesOf, testNames } from "./claims-documents.fixtures.ts";
import type { Example } from "./claims-examples.fixtures.ts";
import {
  examplesIn,
  hasOneService,
  withSlashes,
  withWindowsService,
} from "./claims-examples.fixtures.ts";

const NamedTest = Schema.Struct({ file: Schema.String, name: Schema.String });

/** A sentence that tests show to be true. */
const Tested = Schema.Struct({
  sentence: Schema.String,
  tests: Schema.NonEmptyArray(NamedTest),
});

/** A sentence that no test can show, such as advice, with the reason. */
const Untested = Schema.Struct({
  sentence: Schema.String,
  untested: Schema.NonEmptyString,
});
type Claim = typeof Tested.Type | typeof Untested.Type;

/** An example that does not work with the service of Windows. */
const Exception = Schema.Struct({
  document: Schema.String,
  /** A line that only this example has. */
  line: Schema.NonEmptyString,
  why: Schema.NonEmptyString,
});
type Exception = typeof Exception.Type;

/** The content of `docs/claims.json`. */
export const Ledger = Schema.Struct({
  sections: Schema.Array(
    Schema.Struct({
      document: Schema.String,
      heading: Schema.String,
      claims: Schema.Array(Schema.Union([Tested, Untested])),
    }),
  ),
  /** Examples that are meant for one system. */
  oneSystem: Schema.Array(Exception),
});

/** The decoded claims and exceptions of the ledger. */
export type Ledger = typeof Ledger.Type;
type Section = Ledger["sections"][number];

/** Gives the content of a file of the repository, if it is there. */
type Read = (file: string) => string | undefined;

/**
 * Documents whose examples the gate runs with both path services, and the
 * least number of examples in each that have one service.
 */
export const exampleDocuments: ReadonlyMap<string, number> = new Map([
  ["README.md", 2],
  ["docs/adapters.md", 1],
  ["docs/examples.md", 3],
]);

/** The check runs tests named by their path from the repository root. */
const runsInCheck = (file: string): boolean =>
  /^(?:test|tools\/gates)\/[^\\]+\.test\.ts$/u.test(file)
  && posix.normalize(file) === file;

const checkClaim =
  (read: Read) =>
  (claim: Claim): ReadonlyArray<string> => {
    if (!("tests" in claim)) return [];
    const isGone = ({ file, name }: typeof NamedTest.Type) =>
      !runsInCheck(file) || !testNames(read(file) ?? "").has(name);
    const report = ({ file, name }: typeof NamedTest.Type) =>
      `${file} has no test "${name}"`;
    return claim.tests.filter(isGone).map(report);
  };

/** The extra occurrences in the first list, in their document order. */
const extraSentences = (
  sentences: ReadonlyArray<string>,
  expected: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const remaining = new Map<string, number>();
  for (const sentence of expected) {
    remaining.set(sentence, (remaining.get(sentence) ?? 0) + 1);
  }
  const hasNoMatch = (sentence: string): boolean => {
    const count = remaining.get(sentence) ?? 0;
    if (count === 0) return true;
    remaining.set(sentence, count - 1);
    return false;
  };
  return sentences.filter(hasNoMatch);
};

const checkSection =
  (read: Read) =>
  ({ document, heading, claims }: Section): ReadonlyArray<string> => {
    const sentences = sentencesOf(read(document) ?? "", heading);
    const place = `${document}, ${heading}: `;
    if (sentences === undefined) return [place + "no such section"];
    const sentenceOf = ({ sentence }: Claim) => sentence;
    const claimed = claims.map(sentenceOf);
    const reportNew = (text: string) => `${place}not in the list: ${text}`;
    const reportGone = (text: string) => `${place}no longer there: ${text}`;
    return [
      ...(sentences.length === 0 ? [place + "no sentences"] : []),
      ...extraSentences(sentences, claimed).map(reportNew),
      ...extraSentences(claimed, sentences).map(reportGone),
      ...claims.flatMap(checkClaim(read)),
    ];
  };

/**
 * Compares the list with the documents and the tests. Every sentence of a
 * section in the list has to be there, so a new promise needs a test too.
 * Each example exception must name a document whose examples the gate runs.
 */
export const checkClaims = (
  { sections, oneSystem }: Ledger,
  read: Read,
): ReadonlyArray<string> => {
  const sectionProblems =
    sections.length === 0
      ? ["the list has no sections"]
      : sections.flatMap(checkSection(read));
  const isUnchecked = ({ document }: Exception) =>
    !exampleDocuments.has(document);
  const reportUnchecked = ({ document, line }: Exception) =>
    `${document}, examples are not checked: ${line}`;
  return [
    ...sectionProblems,
    ...oneSystem.filter(isUnchecked).map(reportUnchecked),
  ];
};

/** The first line of an example that is no import, to name it in a report. */
const titleOf = ({ code }: Example): string => {
  const isStatement = (line: string) => line.startsWith("const ");
  return code.split("\n").find(isStatement) ?? code;
};

/**
 * Runs each example of a document that has only the service of POSIX with
 * that of Windows. It has to print the same with other separators, unless the
 * list has a line of it. `outputOf` runs a program and gives what it printed,
 * or `undefined` when it fails.
 */
export const checkExamples = (
  document: string,
  text: string,
  exceptions: ReadonlyArray<Exception>,
  outputOf: (example: Example) => string | undefined,
): ReadonlyArray<string> => {
  const examples = examplesIn(text).filter(hasOneService);
  const hasLine = (example: Example) => (exception: Exception) =>
    exception.document === document
    && example.code.split("\n").includes(exception.line);
  const check = (example: Example): ReadonlyArray<string> => {
    const written = outputOf(withWindowsService(example)) ?? "";
    const works = withSlashes(written) === withSlashes(example.output);
    const isListed = exceptions.some(hasLine(example));
    if (works !== isListed) return [];
    const problem = works
      ? "works on Windows, so it has no place in the list: "
      : "fails with the service of Windows: ";
    return [`${document}, ${problem}${titleOf(example)}`];
  };
  const isUnused = (exception: Exception) => {
    const isMeant = (example: Example) => hasLine(example)(exception);
    return (
      exception.document === document && examples.filter(isMeant).length !== 1
    );
  };
  const reportUnused = ({ line }: Exception) =>
    `${document}, not in exactly one example: ${line}`;
  return [
    ...examples.flatMap(check),
    ...exceptions.filter(isUnused).map(reportUnused),
  ];
};
