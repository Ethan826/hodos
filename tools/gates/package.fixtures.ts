import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import ts from "typescript";
import { endedChildOutput } from "./child-result.ts";
import { projectConfig } from "./compiler-fixture.ts";
import { facade, repository } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

/** The pages for users that the package has beside the README. */
const pages = ["docs/adapters.md", "docs/examples.md", "docs/routes.md"];
const stagingFiles = [
  ...pages,
  "package.json",
  "tsconfig.json",
  "tsconfig.build.json",
  "src",
  "README.md",
  "LICENSE",
  "THIRD_PARTY_NOTICES.txt",
  "tools/prose",
];
/** The libraries that an adapter needs and the main entry does not. */
export const peers = ["effect", "fp-ts", "neverthrow"] as const;
/** An optional peer that the package supports. */
export type Peer = (typeof peers)[number];
/** The entries for routes that need one of those libraries. */
export const routeAdapters = peers.map(peer => peer + "/routes");
/** The entries for zippers that need one of those libraries. */
export const zipperAdapters = peers.map(peer => peer + "/zipper");
/** The entries with a folder of their own, in the order of the manifest. */
export const folderEntries = [
  ...peers,
  ...routeAdapters,
  "routes",
  ...zipperAdapters,
  "zipper",
];
const folderEntry = (folder: string) => `src/facade/${folder}/index.ts`;
const entries = [facade, ...folderEntries.map(folderEntry)];
const archiveName = "library.tgz";
const timeout = 60_000;

/** Creates a packable copy with stale output and no prior library build. */
export const stagePackage = (context: TestContext): string => {
  const staging = temporaryProject(context);
  const copy = (path: string) => {
    cpSync(join(repository, path), join(staging, path), { recursive: true });
  };
  stagingFiles.forEach(copy);
  symlinkSync(
    join(repository, "node_modules"),
    join(staging, "node_modules"),
    "junction",
  );
  mkdirSync(join(staging, "dist/domain"), { recursive: true });
  writeFileSync(join(staging, "dist/domain/removed.js"), "export {}\n");
  return staging;
};

/** Packs the copy through the package manager's normal lifecycle. */
export const pack = (staging: string): string => {
  run("bun", ["pm", "pack", "--filename", archiveName], staging);
  return join(staging, archiveName);
};

/** Installs the local tarball in an empty project. */
export const install = (context: TestContext, archive: string): string => {
  const consumer = temporaryProject(context);
  writeFileSync(join(consumer, "package.json"), '{"type":"module"}\n');
  const tarball = "./" + archiveName;
  cpSync(archive, join(consumer, tarball));
  const cache = join(consumer, "cache");
  run("bun", ["add", "--offline", "--cache-dir", cache, tarball], consumer);
  return consumer;
};

/** Gives the project the libraries that its adapters need. */
export const addPeers = (consumer: string): void => {
  for (const peer of peers) addPeer(consumer, peer);
};

/** Makes one locally installed peer available to a packed consumer. */
export const addPeer = (consumer: string, peer: string): void => {
  symlinkSync(
    join(repository, "node_modules", peer),
    join(consumer, "node_modules", peer),
    "junction",
  );
};

/** Reads the archive's inventory before any package manager unpacks it. */
export const packedFiles = (archive: string): ReadonlyArray<string> => {
  const listing = run("tar", ["-tf", archive], tmpdir());
  assert.ok(listing.endsWith("\n"), listing);
  return listing.split(/\r?\n/).slice(0, -1).sort();
};

/** Reads the manifest shipped in the archive. */
export const packedManifest = (archive: string): unknown =>
  JSON.parse(run("tar", ["-xOf", archive, "package/package.json"], tmpdir()));

/**
 * Finds the entry's transitive modules, including type-only imports, using the
 * source project so extra roots in the build config cannot affect the answer.
 */
export const expectedFiles = (): ReadonlyArray<string> => {
  const { options } = projectConfig("test/tsconfig.json");
  const entry = (path: string) => join(repository, path);
  const program = ts.createProgram(entries.map(entry), options);
  const isModule = (file: ts.SourceFile) =>
    !program.isSourceFileDefaultLibrary(file)
    && !file.fileName.includes("/node_modules/");
  const outputFiles = (file: ts.SourceFile) => {
    const source = pathFromRoot(join(repository, "src"), file.fileName);
    assert.ok(source.endsWith(".ts"), source);
    const modulePath = "package/dist/" + source.slice(0, -".ts".length);
    return [modulePath + ".js", modulePath + ".d.ts"];
  };
  return [
    "package/LICENSE",
    "package/README.md",
    ...pages.map(page => "package/" + page),
    "package/package.json",
    "package/THIRD_PARTY_NOTICES.txt",
    ...program.getSourceFiles().filter(isModule).flatMap(outputFiles),
  ].sort();
};

/** Runs a command in the fixture and reports its output or failure. */
export const run = (
  command: string,
  arguments_: ReadonlyArray<string>,
  cwd: string,
): string =>
  endedChildOutput(
    spawnSync(command, arguments_, {
      cwd,
      encoding: "utf8",
      timeout,
    }),
  );

const temporaryProject = (context: TestContext): string => {
  const path = mkdtempSync(join(tmpdir(), "hodos-package-"));
  context.after(() => {
    rmSync(path, { recursive: true, force: true });
  });
  return path;
};
