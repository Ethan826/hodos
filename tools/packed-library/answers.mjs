/**
 * Calls the four entries of the installed package and compares each answer
 * with the one written here. Run it in a project that has `hodos-path`,
 * `effect`, `fp-ts` and `neverthrow` installed.
 *
 * It is JavaScript because Node 22.0.0, the oldest version that package.json
 * allows, cannot run TypeScript. An answer that depends on the Unicode version
 * of the runtime does not belong here.
 */
import assert from "node:assert/strict";
import { Effect, Result, Schema, pipe } from "effect";
import { isLeft, left } from "fp-ts/lib/Either.js";
import * as main from "hodos-path";
import * as forEffect from "hodos-path/effect";
import * as forFpTs from "hodos-path/fp-ts";
import * as forNeverthrow from "hodos-path/neverthrow";

const { append, posix, url, win32 } = main;

/** The text of a relative file below a directory. */
const below = (library, folder, name) =>
  library.render(append(folder, library.file(library.segment(name))));

/** A share of a Linux distribution, and a path on a drive. */
const linuxFile = String.raw`\\wsl$\Ubuntu\home\ada\notes.txt`;
const driveFile = String.raw`C:\docs\plan.txt`;

const climbing = "../../etc/passwd";
const slashAt = index => ({ code: "ForbiddenCharacter", index });
const taggedSlashAt = index => ({ _tag: "ForbiddenCharacter", index });

const mainAnswers = [
  [posix.render(posix.root), "/"],
  [posix.render(posix.empty), "./"],
  [below(posix, posix.parse("abs", "dir", "/srv/"), "a b"), "/srv/a b"],
  [
    below(url, url.root, "what now? é😀"),
    "/what%20now%3F%20%C3%A9%F0%9F%98%80",
  ],
  [below(win32, win32.drive("C"), "plan.txt"), String.raw`C:\plan.txt`],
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
  [
    main.textOf(
      posix.withExtension(posix.extension("json"))(posix.segment("ada")),
    ),
    "ada.json",
  ],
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
    main.posixPaths.safeRender(main.win32Paths.parse("abs", "file", driveFile)),
    { success: false, error: { code: "InvalidRoot" } },
  ],
];

const { native, posix: effectPosix, posixPaths, Paths } = forEffect;

/** Reads and writes a native path with the service of the program. */
const respelled = Effect.gen(function* () {
  const paths = yield* Paths;
  const path = yield* Effect.fromResult(
    paths.parseLenient("abs", "dir", "/srv//data"),
  );
  return yield* Effect.fromResult(paths.render(path));
});

const decoded = pipe(
  Schema.decodeEffect(native.PathFromString("abs", "file"))(driveFile),
  Effect.map(main.segmentsOf),
  Effect.map(names => names.map(main.textOf)),
);

const effectAnswers = [
  [Effect.runSync(Effect.provide(respelled, Paths.layerPosix)), "/srv/data/"],
  [
    Effect.runSync(Effect.provide(decoded, Paths.layerWin32)),
    ["docs", "plan.txt"],
  ],
  [Result.isSuccess(posixPaths.segment("a")), true],
  [effectPosix.segment("a/b").failure, taggedSlashAt(1)],
];

const nativeFile = forFpTs.native.parse("abs", "file")(driveFile);

const fpTsAnswers = [
  [isLeft(nativeFile(forFpTs.Win32PathsProvider)), false],
  [
    nativeFile(forFpTs.PosixPathsProvider),
    left({ _tag: "WrongAnchor", expected: "abs" }),
  ],
  [forFpTs.url.segment("a/b"), left(taggedSlashAt(1))],
];

const written = forNeverthrow.win32Paths
  .parse("abs", "file", driveFile)
  .andThen(forNeverthrow.win32Paths.render);

const neverthrowAnswers = [
  [written.unwrapOr("refused"), driveFile],
  [forNeverthrow.win32.segment("a/b").error, slashAt(1)],
  [forNeverthrow.win32.share("wsl$$", "a").error, { code: "InvalidServer" }],
];

const answers = Object.entries({
  "hodos-path": mainAnswers,
  "hodos-path/effect": effectAnswers,
  "hodos-path/fp-ts": fpTsAnswers,
  "hodos-path/neverthrow": neverthrowAnswers,
});

for (const [entry, pairs] of answers) {
  for (const [index, [actual, expected]] of pairs.entries()) {
    assert.deepEqual(actual, expected, `${entry}, answer ${index}`);
  }
  console.log(`${entry}: ${pairs.length} answers`);
}
