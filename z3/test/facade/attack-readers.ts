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

/** Gives native writers the same observation interface as concrete writers. */
const nativeLibrary = (paths: hodos.NativePaths): Library<"native"> => {
  const render = (path: AnyPath<"native">) => {
    const result = paths.safeRender(path);
    assert.ok(result.success);
    return result.data;
  };
  return { ...paths, render };
};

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
  <T extends Target>(target: string, library: Library<T>) =>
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
  <T extends Target>(target: string, library: Library<T>) =>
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
  assert.ok("reason" in failure);
  assert.deepEqual(failure, {
    code: "InvalidName",
    position,
    reason: failure.reason,
  });
  return failure.reason;
};

/** Runs both forms of each path reader of one target. */
const pathReadingsOf =
  <T extends Target>(target: string, library: Library<T>) =>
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

/** The outcomes of POSIX native name constructors. */
export const readPosixNativeName = (text: string) =>
  nameReadingsOf("posixPaths", nativeLibrary(hodos.posixPaths))(text);

/** The outcomes of Windows native name constructors. */
export const readWindowsNativeName = (text: string) =>
  nameReadingsOf("win32Paths", nativeLibrary(hodos.win32Paths))(text);

/** The outcomes of native upload name constructors on either system. */
export const readNativeUpload = (text: string) => [
  ...uploadReadingsOf("posixPaths", nativeLibrary(hodos.posixPaths))(text),
  ...uploadReadingsOf("win32Paths", nativeLibrary(hodos.win32Paths))(text),
];

/** The outcomes of the POSIX native path readers. */
export const readPosixNativePath: ReturnType<
  typeof pathReadingsOf<"native">
> = (anchor, endpoint, text) =>
  pathReadingsOf("posixPaths", nativeLibrary(hodos.posixPaths))(
    anchor,
    endpoint,
    text,
  );

/** The outcomes of the Windows native path readers. */
export const readWindowsNativePath: ReturnType<
  typeof pathReadingsOf<"native">
> = (anchor, endpoint, text) =>
  pathReadingsOf("win32Paths", nativeLibrary(hodos.win32Paths))(
    anchor,
    endpoint,
    text,
  );

/** Observes an admitted extension by adding it to an ordinary name. */
const extensionReadings = <T extends Target>(
  target: string,
  library: Constructors<T>,
  text: string,
) => {
  const observe = (
    outcome: SafeResult<hodos.Extension, hodos.InvalidExtension>,
  ) => {
    if (!outcome.success) return { refused: outcome.error };
    const extend = library.withExtension(outcome.data);
    const written = hodos.textOf(extend(library.segment(before)));
    return { names: [written], written };
  };
  return readingPair(
    target,
    "extension",
    () => library.safeExtension(text),
    () => library.extension(text),
    observe,
  );
};

/** The outcomes of both extension constructors of every target. */
export const readExtensions = (text: string) => [
  ...extensionReadings("posix", hodos.posix, text),
  ...extensionReadings("win32", hodos.win32, text),
  ...extensionReadings("url", hodos.url, text),
  ...extensionReadings("posixPaths", hodos.posixPaths, text),
  ...extensionReadings("win32Paths", hodos.win32Paths, text),
];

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

export { exported, roles } from "./attack-roles.ts";
