import assert from "node:assert/strict";
import type * as Hodos from "../../src/facade/index.ts";
import type { Answer } from "./corpus-lines.fixtures.ts";
import {
  answersThatDiffer,
  describe,
  describeFailure,
  lineOf,
} from "./corpus-lines.fixtures.ts";

/** The main entry, supplied from the source or the installed package. */
export type Library = typeof Hodos;

type Target = Hodos.Target;
type Texts<T extends Target> = Pick<
  Hodos.Constructors<T>,
  "safeDirectoryFrom" | "safeSegment" | "safeUploadSegment"
>;

/** The answers about segments, upload names and directories of one name. */
const nameAnswers = (library: Library, text: string): ReadonlyArray<Answer> => {
  const { posix, posixPaths, textOf, url, win32, win32Paths } = library;
  const describeUpload = describe(text, textOf<"posix">);
  const describeWindows = describe(text, textOf<"win32">);
  const upload = describeUpload(posix.safeUploadSegment(text));
  const windowsName = describeWindows(win32.safeSegment(text));
  const answersOf = namesForTarget(library, text, upload);
  return [
    ...answersOf("posix", posix),
    ...answersOf("win32", win32),
    ...answersOf("url", url),
    { reader: "upload", answer: upload },
    ...answersOf("posixPaths", posixPaths, windowsName),
    ...answersOf("win32Paths", win32Paths, windowsName),
  ];
};

/** Omits upload, list and service answers that follow from the name rules. */
const namesForTarget =
  ({ textOf }: Library, text: string, upload: string) =>
  <T extends Target>(
    target: string,
    { safeDirectoryFrom, safeSegment, safeUploadSegment }: Texts<T>,
    serviceName?: string,
  ): ReadonlyArray<Answer> => {
    const describeName = describe(text, textOf<T>);
    const name = describeName(safeSegment(text));
    const list = safeDirectoryFrom([text]);
    const inList = list.success ? "ok" : describeFailure(list.error);
    const listed = name === "ok" ? name : `InvalidName@0(${name})`;
    const segmentReader = target + ".segment";
    const uploadReader = target + ".upload";
    const listReader = target + ".list";
    const expected = [
      { reader: uploadReader, answer: upload },
      { reader: listReader, answer: listed },
    ];
    if (serviceName !== undefined) {
      expected.push({ reader: segmentReader, answer: serviceName });
    }
    return answersThatDiffer(
      [
        { reader: segmentReader, answer: name },
        { reader: uploadReader, answer: describeName(safeUploadSegment(text)) },
        { reader: listReader, answer: inList },
      ],
      expected,
    );
  };

const letterOrDigit = /^[A-Za-z0-9]$/u;

/** The extension rule, with the position counted in UTF-16 code units. */
const suffixAnswer = (text: string): string => {
  const isOutside = (unit: string) => !letterOrDigit.test(unit);
  const index = text.split("").findIndex(isOutside);
  if (text === "") return "EmptyExtension";
  return index < 0 ? "ok" : "ForbiddenCharacter@" + String(index);
};

/** What the functions for an extension and for a share say. */
const partAnswers = (library: Library, text: string): ReadonlyArray<Answer> => {
  const { posix, textOf, win32 } = library;
  const suffixOf = (extension: Hodos.Extension) => {
    const add = posix.withExtension(extension);
    return textOf(add(posix.segment("a"))).slice("a.".length);
  };
  const server = win32.safeShare(text, "d");
  const share = win32.safeShare("s", text);
  const describeSuffix = describe(text, suffixOf);
  const describeServer = describe(`\\\\${text}\\d\\`, win32.render);
  const describeShare = describe(`\\\\s\\${text}\\`, win32.render);
  const extension = posix.safeExtension(text);
  return [
    { reader: "extension", answer: describeSuffix(extension) },
    { reader: "server", answer: describeServer(server) },
    { reader: "share", answer: describeShare(share) },
  ];
};

/** A function that reads paths, with the words for the two ends of a path. */
interface PathReader<T extends Target> {
  readonly name: string;
  readonly ends: readonly [Hodos.Endpoint<T>, Hodos.Endpoint<T>];
  readonly read: Hodos.SafeReader<T>;
  readonly write: (path: Hodos.AnyPath<T>) => string;
}

const anchors: ReadonlyArray<Hodos.Anchor> = ["abs", "rel"];
const nativeEnds: PathReader<"posix">["ends"] = ["dir", "file"];
const urlEnds: PathReader<"url">["ends"] = ["trailingSlash", "noTrailingSlash"];

/** Whether the failure holds only its code and the expected anchor or end. */
const isOtherKind = (
  failure: Hodos.InvalidPath<Target>,
  anchor: string,
  end: string,
): boolean =>
  Object.keys(failure).length === 2
  && ((failure.code === "WrongAnchor" && failure.expected === anchor)
    || (failure.code === "WrongEndpoint" && failure.expected === end));

/**
 * Asks for absolute and relative paths, each with both possible endpoints.
 * Omits ordinary wrong-anchor and wrong-endpoint failures. When all four
 * calls give the same answer, writes it once.
 */
const pathAnswers =
  (text: string) =>
  <T extends Target>({
    name,
    ends,
    read,
    write,
  }: PathReader<T>): ReadonlyArray<Answer> => {
    const describePath = describe(text, write);
    const answersFrom = (anchor: Hodos.Anchor) => {
      const answerTo = (end: Hodos.Endpoint<T>): ReadonlyArray<Answer> => {
        const result = read(anchor, end, text);
        const reader = [name, anchor, end === ends[0] ? "dir" : "file"].join(
          " ",
        );
        return !result.success && isOtherKind(result.error, anchor, end)
          ? []
          : [{ reader, answer: describePath(result) }];
      };
      return ends.flatMap(answerTo);
    };
    const answers = anchors.flatMap(answersFrom);
    const [first] = answers;
    const isFirst = ({ answer }: Answer) => answer === first?.answer;
    const hasAllAnswers = answers.length === anchors.length * ends.length;
    return first !== undefined && hasAllAnswers && answers.every(isFirst)
      ? [{ reader: name, answer: first.answer }]
      : answers;
  };

/** The strict and the lenient reader of a target, with one writer. */
const readersOf = <T extends Target>(
  name: string,
  ends: PathReader<T>["ends"],
  target: {
    readonly safeParse: Hodos.SafeReader<T>;
    readonly safeParseLenient: Hodos.SafeReader<T>;
  },
  write: PathReader<T>["write"],
): ReadonlyArray<PathReader<T>> => [
  { name: name + ".strict", ends, read: target.safeParse, write },
  { name: name + ".lenient", ends, read: target.safeParseLenient, write },
];

const serviceReaders = (name: string, paths: Hodos.NativePaths) => {
  const write = (path: Hodos.AnyPath<"native">) => {
    const written = paths.safeRender(path);
    return written.success ? written.data : written.error.code;
  };
  return readersOf(name, nativeEnds, paths, write);
};

/** The two answers to a text that is one name, without a start or an end. */
const pathsOfName = (
  target: string,
  separator: string,
  text: string,
  name: string,
): ReadonlyArray<Answer> => {
  const refused = `InvalidName@0(${name})`;
  const describeClosed = describe(text, String);
  const closed = describeClosed({ success: true, data: text + separator });
  const [file, folder] = name === "ok" ? ["ok", closed] : [refused, refused];
  return [
    { reader: target + ".strict rel file", answer: file },
    { reader: target + ".lenient rel file", answer: file },
    { reader: target + ".lenient rel dir", answer: folder },
  ];
};

/** The answers of the readers of a path service, as if `win32` gave them. */
const asService = ({ reader, answer }: Answer): Answer => ({
  reader: reader.replace("win32", "win32Paths"),
  answer,
});

/**
 * Groups the main entry's answers, as in `ReservedName: win32.segment`.
 * `segment` covers all three targets. `url rel file` covers both URL readers.
 * The final count covers derived answers omitted for extensions, shares,
 * single-name paths and `win32Paths`.
 */
export const answerLine = (library: Library, text: string): string => {
  const names = nameAnswers(library, text);
  const { windows, paths } = readPaths(library, text);
  const windowsName = segmentAnswer(names, "win32");
  const share =
    windowsName === "ok" ? "ok" : `InvalidShareName(${windowsName})`;
  const answers = [...partAnswers(library, text), ...paths];
  const own = answersThatDiffer(answers, [
    { reader: "extension", answer: suffixAnswer(text) },
    { reader: "share", answer: share },
    ...pathsOfName("posix", "/", text, segmentAnswer(names, "posix")),
    ...pathsOfName("win32", "\\", text, windowsName),
    ...pathsOfName("posixPaths", "/", text, windowsName),
    ...windows.map(asService),
  ]);
  const following = String(answers.length - own.length);
  return `${lineOf([...names, ...own])}; ${following} follow`;
};

const segmentAnswer = (names: ReadonlyArray<Answer>, target: string) => {
  const isTarget = ({ reader }: Answer) => reader === target + ".segment";
  const segment = names.find(isTarget);
  assert.ok(segment !== undefined, `Missing ${target}.segment answer`);
  return segment.answer;
};

const readPaths = (library: Library, text: string) => {
  const { posix, posixPaths, url, win32, win32Paths } = library;
  const answersOf = pathAnswers(text);
  const windows = readersOf("win32", nativeEnds, win32, win32.render).flatMap(
    answersOf,
  );
  const paths = [
    ...readersOf("posix", nativeEnds, posix, posix.render).flatMap(answersOf),
    ...windows,
    ...readersOf("url", urlEnds, url, url.render).flatMap(answersOf),
    ...serviceReaders("posixPaths", posixPaths).flatMap(answersOf),
    ...serviceReaders("win32Paths", win32Paths).flatMap(answersOf),
  ];
  return { windows, paths };
};
