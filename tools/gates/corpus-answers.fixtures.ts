import type * as Hodos from "../../src/facade/index.ts";
import type { Answer } from "./corpus-lines.fixtures.ts";
import {
  answersThatDiffer,
  describe,
  describeFailure,
} from "./corpus-lines.fixtures.ts";
import { lineOf } from "./corpus-lines.fixtures.ts";

// This module gets the library as an argument and imports only its types, so
// that the same code can ask the source and the installed package.

/** The main entry of the library. */
export type Library = typeof Hodos;

type Target = Hodos.Target;
type Texts<T extends Target> = Pick<
  Hodos.Constructors<T>,
  "safeDirectoryFrom" | "safeSegment" | "safeUploadSegment"
>;

/**
 * What the functions for names say. `upload` has the same rules on every
 * target, and a path service has the names of Windows, so their answers are
 * left out unless they differ. So is the answer to a list with one text.
 */
const nameAnswers = (library: Library, text: string): ReadonlyArray<Answer> => {
  const { posix, posixPaths, textOf, url, win32, win32Paths } = library;
  const upload = describe(text, textOf<"posix">)(posix.safeUploadSegment(text));
  const windowsName = describe(text, textOf<"win32">)(win32.safeSegment(text));
  const answersOf = <T extends Target>(
    target: string,
    { safeDirectoryFrom, safeSegment, safeUploadSegment }: Texts<T>,
    expected: ReadonlyArray<Answer>,
  ): ReadonlyArray<Answer> => {
    const describeName = describe(text, textOf<T>);
    const name = describeName(safeSegment(text));
    const list = safeDirectoryFrom([text]);
    const inList = list.success ? "ok" : describeFailure(list.error);
    const answers = [
      { reader: target + ".segment", answer: name },
      {
        reader: target + ".upload",
        answer: describeName(safeUploadSegment(text)),
      },
      { reader: target + ".list", answer: inList },
    ];
    const listed = name === "ok" ? name : `InvalidName@0(${name})`;
    return answersThatDiffer(answers, [
      ...expected,
      { reader: target + ".upload", answer: upload },
      { reader: target + ".list", answer: listed },
    ]);
  };
  const serviceName = (reader: string) => [{ reader, answer: windowsName }];
  return [
    ...answersOf("posix", posix, []),
    ...answersOf("win32", win32, []),
    ...answersOf("url", url, []),
    { reader: "upload", answer: upload },
    ...answersOf("posixPaths", posixPaths, serviceName("posixPaths.segment")),
    ...answersOf("win32Paths", win32Paths, serviceName("win32Paths.segment")),
  ];
};

const letterOrDigit = /^[A-Za-z0-9]$/u;

/** What `extension` has to say, found by going through the UTF-16 units. */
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
  const describeRoot = (expected: string) => describe(expected, win32.render);
  return [
    {
      reader: "extension",
      answer: describe(text, suffixOf)(posix.safeExtension(text)),
    },
    { reader: "server", answer: describeRoot(`\\\\${text}\\d\\`)(server) },
    { reader: "share", answer: describeRoot(`\\\\s\\${text}\\`)(share) },
  ];
};

/** A function that reads paths, with the words for the two ends of a path. */
interface PathReader<T extends Target> {
  readonly name: string;
  readonly ends: readonly [Hodos.Endpoint<T>, Hodos.Endpoint<T>];
  readonly read: Hodos.SafeReader<T>;
  readonly write: (path: Hodos.AnyPath<T>) => string;
}

const anchors = ["abs", "rel"] as const;

/** Whether a text only starts or ends otherwise than the caller asked. */
const isOtherKind = (
  failure: Hodos.InvalidPath<Target>,
  anchor: string,
  end: string,
): boolean =>
  (failure.code === "WrongAnchor" && failure.expected === anchor)
  || (failure.code === "WrongEndpoint" && failure.expected === end);

/**
 * What a reader says for both starts and both ends. The answer that the text
 * has another start or end is left out, because every text gets it. An answer
 * that all four calls give is written once.
 */
const pathAnswers =
  (text: string) =>
  <T extends Target>({
    name,
    ends,
    read,
    write,
  }: PathReader<T>): ReadonlyArray<Answer> => {
    const answersFrom = (anchor: Hodos.Anchor) => {
      const answerTo = (end: Hodos.Endpoint<T>): ReadonlyArray<Answer> => {
        const result = read(anchor, end, text);
        const reader = [name, anchor, end === ends[0] ? "dir" : "file"].join(
          " ",
        );
        return !result.success && isOtherKind(result.error, anchor, end)
          ? []
          : [{ reader, answer: describe(text, write)(result) }];
      };
      return ends.flatMap(answerTo);
    };
    const answers = anchors.flatMap(answersFrom);
    const [first] = answers;
    const isFirst = ({ answer }: Answer) => answer === first?.answer;
    return first !== undefined && answers.length > 2 && answers.every(isFirst)
      ? [{ reader: name, answer: first.answer }]
      : answers;
  };

const nativeEnds = ["dir", "file"] as const;
const urlEnds = ["trailingSlash", "noTrailingSlash"] as const;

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
  const closed = describe(
    text,
    String,
  )({ success: true, data: text + separator });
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
 * Everything that the main entry says about a text, on one line. Functions
 * with the same answer stand together, as in `ReservedName: win32.segment`.
 * `segment` alone means that of all three targets, and `url rel file` both the
 * strict and the lenient reader.
 * An answer is left out if it follows: from the letters for `extension`, from
 * the answer about the name for a share and a path with one name, and from
 * the answer of `win32` for `win32Paths`. The line ends in the number of
 * those, so that none of them can go missing.
 */
export const answerLine = (library: Library, text: string): string => {
  const { posix, posixPaths, url, win32, win32Paths } = library;
  const answersOf = pathAnswers(text);
  const names = nameAnswers(library, text);
  const nameOf = (target: string) => {
    const isTarget = ({ reader }: Answer) => reader === target + ".segment";
    return names.find(isTarget)?.answer ?? "";
  };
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
  const windowsName = nameOf("win32");
  const share =
    windowsName === "ok" ? "ok" : `InvalidShareName(${windowsName})`;
  const answers = [...partAnswers(library, text), ...paths];
  const own = answersThatDiffer(answers, [
    { reader: "extension", answer: suffixAnswer(text) },
    { reader: "share", answer: share },
    ...pathsOfName("posix", "/", text, nameOf("posix")),
    ...pathsOfName("win32", "\\", text, windowsName),
    ...pathsOfName("posixPaths", "/", text, windowsName),
    ...windows.map(asService),
  ]);
  const following = String(answers.length - own.length);
  return `${lineOf([...names, ...own])}; ${following} follow`;
};
