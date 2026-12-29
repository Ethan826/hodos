import assert from "node:assert/strict";
import { Effect, Result, Schema, pipe } from "effect";
import { left, right } from "fp-ts/lib/Either.js";
import { flatMap } from "fp-ts/lib/ReaderEither.js";
import { err, ok } from "neverthrow";
import type * as Main from "../../src/facade/index.ts";
import type * as ForEffect from "../../src/facade/effect/index.ts";
import type * as ForFpTs from "../../src/facade/fp-ts/index.ts";
import type * as ForNeverthrow from "../../src/facade/neverthrow/index.ts";
import type * as EffectRoutes from "../../src/facade/effect/routes/index.ts";
import type * as FpTsRoutes from "../../src/facade/fp-ts/routes/index.ts";
import type * as Routes from "../../src/facade/routes/index.ts";

// The answers that the installed package has to give, for each of its twelve
// entries. Node 22.0.0, the oldest version that package.json allows, cannot
// run TypeScript, so the types are removed first and
// `tools/packed-library/answers.mjs` runs the result. An answer that depends
// on the Unicode version of the runtime does not belong here.

/** Named here, because an import with this name is wider than 80 columns. */
type NeverthrowRoutes =
  typeof import("../../src/facade/neverthrow/routes/index.ts");

type Zippers = typeof import("../../src/facade/zipper/index.ts");
/** The functions that every entry for zippers has in the same form. */
type SharedZippers = Pick<Zippers, "children" | "extract" | "zipper">;

/** The twelve entries of the installed package. */
export interface Entries {
  readonly main: typeof Main;
  readonly forEffect: typeof ForEffect;
  readonly forFpTs: typeof ForFpTs;
  readonly forNeverthrow: typeof ForNeverthrow;
  readonly routes: typeof Routes;
  readonly effectRoutes: typeof EffectRoutes;
  readonly fpTsRoutes: typeof FpTsRoutes;
  readonly neverthrowRoutes: NeverthrowRoutes;
  readonly zippers: Zippers;
  readonly effectZippers: SharedZippers;
  readonly fpTsZippers: SharedZippers;
  readonly neverthrowZippers: SharedZippers;
}

/** What a call gave, and what it has to give. */
type Answer = readonly [actual: unknown, expected: unknown];
type Answers = ReadonlyArray<Answer>;

/** A share of a Linux distribution, and a path on a drive. */
const linuxFile = String.raw`\\wsl$\Ubuntu\home\ada\notes.txt`;
const driveFile = String.raw`C:\docs\plan.txt`;

const climbing = "../../etc/passwd";
const slashAt = (index: number) => ({ code: "ForbiddenCharacter", index });
const taggedSlashAt = (index: number) => ({
  _tag: "ForbiddenCharacter",
  index,
});

const mainAnswers = (main: Entries["main"]): Answers => {
  const { append, posix, url, win32 } = main;
  const addJson = posix.withExtension(posix.extension("json"));
  return [
    [posix.render(posix.root), "/"],
    [posix.render(posix.empty), "./"],
    [
      posix.render(
        append(
          posix.parse("abs", "dir", "/srv/"),
          posix.file(posix.segment("a b")),
        ),
      ),
      "/srv/a b",
    ],
    [
      url.render(append(url.root, url.file(url.segment("what now? é😀")))),
      "/what%20now%3F%20%C3%A9%F0%9F%98%80",
    ],
    [
      win32.render(
        append(win32.drive("C"), win32.file(win32.segment("plan.txt"))),
      ),
      String.raw`C:\plan.txt`,
    ],
    [win32.render(win32.parse("abs", "file", linuxFile)), linuxFile],
    [
      win32.rootOf(win32.parse("abs", "file", linuxFile)),
      { kind: "share", server: "wsl$", share: "Ubuntu" },
    ],
    [
      win32.render(win32.parseLenient("abs", "dir", "c:/docs//new")),
      "C:\\docs\\new\\",
    ],
    [posix.render(posix.fromWin32(win32.parse("rel", "file", "a\\b"))), "a/b"],
    [
      main
        .segmentsOf(url.parse("abs", "noTrailingSlash", "/caf%C3%A9/x"))
        .map(main.textOf),
      ["café", "x"],
    ],
    [pipe("ada", posix.segment, addJson, main.textOf), "ada.json"],
    [main.equals(posix.root, posix.parse("abs", "dir", "/")), true],
    [
      posix.safeSegment(climbing),
      { success: false, error: slashAt(climbing.indexOf("/")) },
    ],
    [
      posix.safeSegment("\ud800"),
      { success: false, error: { code: "UnpairedSurrogate", index: 0 } },
    ],
    [
      win32.safeSegment("nul.txt"),
      { success: false, error: { code: "ReservedName" } },
    ],
    [
      win32.safeSegment("a. ."),
      { success: false, error: { code: "TrailingDotOrSpace", index: 1 } },
    ],
    [
      win32.safeParse("abs", "dir", String.raw`\\?\C:\a` + "\\"),
      { success: false, error: { code: "InvalidRoot" } },
    ],
    [
      url.safeParse("abs", "noTrailingSlash", "/a/%ff"),
      { success: false, error: { code: "InvalidEncoding", position: 1 } },
    ],
    [
      url.safeDirectoryFrom(["a", ".."]),
      {
        success: false,
        error: {
          code: "InvalidName",
          position: 1,
          reason: { code: "DotSegment", text: ".." },
        },
      },
    ],
    [main.textOf(main.posixPaths.uploadSegment("report.pdf")), "report.pdf"],
    [
      main.win32Paths.safeUploadSegment(climbing),
      { success: false, error: slashAt(climbing.indexOf("/")) },
    ],
    [main.posixPaths.safeUploadSegment("a%2fb").success, false],
    [
      main.posixPaths.safeRender(
        main.win32Paths.parse("abs", "file", driveFile),
      ),
      { success: false, error: { code: "InvalidRoot" } },
    ],
  ];
};

const effectAnswers = Effect.fn("effectAnswers")(function* (
  library: Entries["forEffect"],
) {
  const { native, posix, posixPaths, Paths, segmentsOf, textOf } = library;
  /** Reads and writes a native path with the service of the program. */
  const respelled = Effect.gen(function* () {
    const paths = yield* Paths;
    const path = yield* Effect.fromResult(
      paths.parseLenient("abs", "dir", "/srv//data"),
    );
    return yield* Effect.fromResult(paths.render(path));
  });
  const nameTexts = (names: ReadonlyArray<ForEffect.Segment<"native">>) =>
    names.map(textOf);
  const decoded = pipe(
    Schema.decodeEffect(native.PathFromString("abs", "file"))(driveFile),
    Effect.map(segmentsOf),
    Effect.map(nameTexts),
  );
  const answers: Answers = [
    [yield* Effect.provide(respelled, Paths.layerPosix), "/srv/data/"],
    [yield* Effect.provide(decoded, Paths.layerWin32), ["docs", "plan.txt"]],
    [Result.isSuccess(posixPaths.segment("a")), true],
    [posix.segment("a/b"), Result.fail(taggedSlashAt(1))],
  ];
  return answers;
});

const fpTsAnswers = (library: Entries["forFpTs"]): Answers => {
  const { native, url, PosixPathsProvider, Win32PathsProvider } = library;
  const nativeFile = pipe(driveFile, native.parse("abs", "file"));
  const written = flatMap(nativeFile, native.render);
  return [
    [written(Win32PathsProvider), right(driveFile)],
    [
      nativeFile(PosixPathsProvider),
      left({ _tag: "WrongAnchor", expected: "abs" }),
    ],
    [url.segment("a/b"), left(taggedSlashAt(1))],
  ];
};

const neverthrowAnswers = (library: Entries["forNeverthrow"]): Answers => {
  const { win32, win32Paths } = library;
  const written = win32Paths
    .parse("abs", "file", driveFile)
    .andThen(win32Paths.render);
  return [
    [written, ok(driveFile)],
    [win32.segment("a/b"), err(slashAt(1))],
    [win32.share("wsl$$", "a"), err({ code: "InvalidServer" })],
  ];
};

const routesAnswers = (library: Entries["routes"]): Answers => {
  const { integer, list, optional, param, text } = library;
  const reports = library.append(
    library.route(["users", param("user_id", integer)]),
    library.route(["é"], { tag: optional(list(text)), at: library.instant }),
  );
  const values = {
    path: { user_id: 7 },
    query: { tag: ["a b", "+&=😀"], at: new Date(0) },
  };
  const written =
    "/users/7/%C3%A9?tag=a%20b&tag=%2B%26%3D%F0%9F%98%80"
    + "&at=1970-01-01T00%3A00%3A00.000Z";
  const refused = { code: "UnknownParameter" } as const;
  return [
    [library.safeRender(reports, values), { success: true, data: written }],
    [library.parse(reports, written), values],
    [
      library.safeParseLenient(reports, written + "&utm=a+b"),
      { success: true, data: { ...values, unknown: [["utm", "a b"]] } },
    ],
    [
      library.safeParse(reports, written + "&utm=1"),
      { success: false, error: refused },
    ],
    [
      library.safePattern(reports),
      { success: false, error: { code: "NoCommonPattern" } },
    ],
    [
      library.safeParse(reports, "/users/7/x"),
      {
        success: false,
        error: { code: "NoMatch", problem: "otherName", position: 2 },
      },
    ],
    [
      library.safeRender(
        library.route([param("p", library.pair(library.oneOf(10, 25), text))]),
        { path: { p: [25, "a"] } },
      ),
      { success: true, data: "/25%2Ca" },
    ],
    [
      library.describeFailure(refused),
      "The URL has a query parameter that the route does not declare.",
    ],
  ];
};

const mismatch = { problem: "otherName", position: 0 } as const;
const mismatchSentence = "The URL differs from the route at name 1.";

const effectRoutesAnswers = (library: Entries["effectRoutes"]): Answers => {
  const user = library.route(["users", library.param("id", library.integer)]);
  const values = { path: { id: 7 }, query: {} };
  const failure = { _tag: "NoMatch", ...mismatch } as const;
  return [
    [library.parse(user, "/users/7"), Result.succeed(values)],
    [library.renderUrl(user, values), Result.succeed("/users/7")],
    [library.parse(user, "/x/7"), Result.fail(failure)],
    [library.describeFailure(failure), mismatchSentence],
  ];
};

const fpTsRoutesAnswers = (library: Entries["fpTsRoutes"]): Answers => {
  const user = library.route(["users", library.param("id", library.integer)]);
  const values = { path: { id: 7 }, query: {} };
  const failure = { _tag: "NoMatch", ...mismatch } as const;
  return [
    [pipe("/users/7", library.parse(user)), right(values)],
    [pipe(values, library.renderUrl(user)), right("/users/7")],
    [pipe("/x/7", library.parse(user)), left(failure)],
    [library.describeFailure(failure), mismatchSentence],
  ];
};

const neverthrowRoutesAnswers = (
  library: Entries["neverthrowRoutes"],
): Answers => {
  const user = library.route(["users", library.param("id", library.integer)]);
  const values = { path: { id: 7 }, query: {} };
  const failure = { code: "NoMatch", ...mismatch } as const;
  return [
    [library.parse(user, "/users/7"), ok(values)],
    [library.renderUrl(user, values), ok("/users/7")],
    [library.parse(user, "/x/7"), err(failure)],
    [library.describeFailure(failure), mismatchSentence],
  ];
};

/** Every entry reads the trees that `tree` of the plain entry makes. */
const zipperAnswers = (
  { main: { posix }, zippers: { tree } }: Entries,
  { children, extract, zipper }: SharedZippers,
): Answers => {
  const files = tree("posix", 1, [[posix.segment("a"), tree("posix", 7)]]);
  return [[children(zipper(files)).map(extract), [7]]];
};

/** Compares every answer, and gives a line for each entry with its count. */
export const checkAnswers = Effect.fn("checkAnswers")(function* (
  entries: Entries,
) {
  const answers = Object.entries({
    "hodos-path": mainAnswers(entries.main),
    "hodos-path/effect": yield* effectAnswers(entries.forEffect),
    "hodos-path/fp-ts": fpTsAnswers(entries.forFpTs),
    "hodos-path/neverthrow": neverthrowAnswers(entries.forNeverthrow),
    "hodos-path/routes": routesAnswers(entries.routes),
    "hodos-path/effect/routes": effectRoutesAnswers(entries.effectRoutes),
    "hodos-path/fp-ts/routes": fpTsRoutesAnswers(entries.fpTsRoutes),
    "hodos-path/neverthrow/routes": neverthrowRoutesAnswers(
      entries.neverthrowRoutes,
    ),
    "hodos-path/zipper": zipperAnswers(entries, entries.zippers),
    "hodos-path/effect/zipper": zipperAnswers(entries, entries.effectZippers),
    "hodos-path/fp-ts/zipper": zipperAnswers(entries, entries.fpTsZippers),
    "hodos-path/neverthrow/zipper": zipperAnswers(
      entries,
      entries.neverthrowZippers,
    ),
  });
  return answers.map(checkEntry);
});

/** Reports the entry and position if a packed answer differs. */
const checkEntry = ([entry, pairs]: readonly [string, Answers]): string => {
  for (const [index, [actual, expected]] of pairs.entries()) {
    const label = `${entry}, answer ${String(index)}`;
    assert.deepEqual(actual, expected, label);
  }
  return `${entry}: ${String(pairs.length)} answers`;
};
