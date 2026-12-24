import assert from "node:assert/strict";
import type {
  Anchor,
  AnyPath,
  Constructors,
  Endpoint,
  InvalidPath,
  InvalidText,
  SafeResult,
  Target,
} from "../../src/facade/index.ts";
import * as hodos from "../../src/facade/index.ts";
import { textsOf } from "../domain/fixtures.ts";
import { readingPair } from "./pair-readings.ts";
import type { Outcome, Reading } from "./pair-readings.ts";

export type { Outcome, Reading } from "./pair-readings.ts";

/** Reads the text of a path that should have this start and this end. */
type SafePathReader<T extends Target> = (
  anchor: Anchor,
  endpoint: Endpoint<T>,
  text: string,
) => SafeResult<AnyPath<T>, InvalidPath<T>>;

type PathReader<T extends Target> = (
  anchor: Anchor,
  endpoint: Endpoint<T>,
  text: string,
) => AnyPath<T>;

/** The functions of a target that read or write text. */
interface Library<T extends Target> extends Constructors<T> {
  readonly safeParse: SafePathReader<T>;
  readonly safeParseLenient: SafePathReader<T>;
  readonly parse: PathReader<T>;
  readonly parseLenient: PathReader<T>;
  readonly render: (path: AnyPath<T>) => string;
}

/** The position at which directoryFrom meets the name of an attack. */
const second = 1;

/** An ordinary name in front of the name of an attack. */
const before = "a";

/** Runs both forms of each name function of one target. */
const nameReadingsOf =
  <T extends Target>(target: T, library: Library<T>) =>
  (text: string): ReadonlyArray<Reading> => [
    ...readingPair(
      target,
      "segment",
      () => library.safeSegment(text),
      () => library.segment(text),
      result =>
        result.success
          ? writtenFile(library, result.data)
          : { refused: result.error },
    ),
    ...readingPair(
      target,
      "directoryFrom",
      () => library.safeDirectoryFrom([before, text]),
      () => library.directoryFrom([before, text]),
      result =>
        result.success
          ? lastName(library, result.data)
          : { refused: reasonAt(second, result.error) },
    ),
  ];

/** The name alone, as a relative file. */
const writtenFile = <T extends Target>(
  library: Library<T>,
  name: hodos.Segment<T>,
): Outcome => {
  const path = library.file(name);
  return { names: textsOf(path), written: library.render(path) };
};

/** Runs both forms of the upload name constructor. */
const uploadReadingsOf =
  <T extends Target>(target: T, library: Library<T>) =>
  (text: string): ReadonlyArray<Reading> =>
    readingPair(
      target,
      "uploadSegment",
      () => library.safeUploadSegment(text),
      () => library.uploadSegment(text),
      result =>
        result.success
          ? writtenFile(library, result.data)
          : { refused: result.error },
    );

/** The second name of a directory, and its spelling without its slashes. */
const lastName = <T extends Target>(
  library: Library<T>,
  path: AnyPath<T>,
): Outcome => {
  const [first, ...names] = textsOf(path);
  assert.equal(first, before);
  const written = library.render(path);
  return { names, written: written.slice(before.length + 1, -1) };
};

/** The reason alone, after checking the outer failure and its position. */
const reasonAt = <T extends Target>(
  position: number,
  failure: InvalidText<T>,
) => {
  assert.deepEqual(failure, {
    code: "InvalidName",
    position,
    reason: failure.reason,
  });
  return failure.reason;
};

/** Runs both forms of each path reader of one target. */
const pathReadingsOf =
  <T extends Target>(target: T, library: Library<T>) =>
  (
    anchor: Anchor,
    endpoint: Endpoint<T>,
    text: string,
  ): Readonly<Record<"strict" | "lenient", ReadonlyArray<Reading>>> => {
    const observe = (reading: SafeResult<AnyPath<T>, InvalidPath<T>>) =>
      reading.success
        ? {
            names: textsOf(reading.data),
            written: library.render(reading.data),
          }
        : { refused: reading.error };
    const read = (
      safe: SafePathReader<T>,
      throwing: PathReader<T>,
      reader: string,
    ) =>
      readingPair(
        target,
        reader,
        () => safe(anchor, endpoint, text),
        () => throwing(anchor, endpoint, text),
        observe,
      );
    return {
      strict: read(library.safeParse, library.parse, "parse"),
      lenient: read(
        library.safeParseLenient,
        library.parseLenient,
        "parseLenient",
      ),
    };
  };

/** The outcomes of both POSIX name constructors. */
export const readPosixName = nameReadingsOf("posix", hodos.posix);

/** The outcomes of both Windows name constructors. */
export const readWin32Name = nameReadingsOf("win32", hodos.win32);

/** The outcomes of both URL name constructors. */
export const readUrlName = nameReadingsOf("url", hodos.url);

/** The outcomes of both POSIX upload name constructors. */
export const readPosixUpload = uploadReadingsOf("posix", hodos.posix);

/** The outcomes of both Windows upload name constructors. */
export const readWin32Upload = uploadReadingsOf("win32", hodos.win32);

/** The outcomes of both URL upload name constructors. */
export const readUrlUpload = uploadReadingsOf("url", hodos.url);

/** The outcomes of both POSIX path readers. */
export const readPosixPath = pathReadingsOf("posix", hodos.posix);

/** The outcomes of both Windows path readers. */
export const readWin32Path = pathReadingsOf("win32", hodos.win32);

/** The outcomes of both URL path readers. */
export const readUrlPath = pathReadingsOf("url", hodos.url);

/** Makes a share root from its two names, using both forms. */
export const readShare = (server: string, share: string) =>
  readingPair(
    "win32",
    "share",
    () => hodos.win32.safeShare(server, share),
    () => hodos.win32.share(server, share),
    made =>
      made.success
        ? {
            names: textsOf(made.data),
            written: hodos.win32.render(made.data),
          }
        : { refused: made.error },
  );

/** The kind of text a public function reads, if it reads any. */
type Role = "name" | "path" | "share" | "no text";

/** What each function of a target does with text. */
type Roles<Module> = Readonly<Record<keyof Module, Role>>;

/** The readers and constructors shared by every target. */
const common = {
  segment: "name",
  directoryFrom: "name",
  parse: "path",
  parseLenient: "path",
  safeSegment: "name",
  safeDirectoryFrom: "name",
  uploadSegment: "name",
  safeUploadSegment: "name",
  safeParse: "path",
  safeParseLenient: "path",
  directory: "no text",
  empty: "no text",
  file: "no text",
  render: "no text",
} as const;

/**
 * The kind of text of every public function. A function that is added to
 * the library must be added here, and one that reads text must also run in
 * one of the readers above. `drive` takes one of 26 letters by its type.
 */
export const roles: Readonly<{
  posix: Roles<typeof hodos.posix>;
  win32: Roles<typeof hodos.win32>;
  url: Roles<typeof hodos.url>;
  top: Roles<Omit<typeof hodos, "posix" | "win32" | "url">>;
}> = {
  posix: { ...common, root: "no text", fromWin32: "no text" },
  win32: {
    ...common,
    drive: "no text",
    share: "share",
    safeShare: "share",
    rootOf: "no text",
  },
  url: { ...common, root: "no text" },
  top: {
    anchorOf: "no text",
    endpointOf: "no text",
    equals: "no text",
    segmentsOf: "no text",
    targetOf: "no text",
    textOf: "no text",
    append: "no text",
  },
};

const { posix, win32, url, ...top } = hodos;

/** The names that the library exports now, for comparison with roles. */
export const exported = {
  posix: Object.keys(posix),
  win32: Object.keys(win32),
  url: Object.keys(url),
  top: Object.keys(top),
};
