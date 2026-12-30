import { createHash } from "node:crypto";
import type { Dirent } from "node:fs";
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, sep } from "node:path";
import { record, strictJson } from "./vendor-lock.ts";
import { pathFromRoot, slashPath } from "./system-path.ts";

const skillsDirectory = ".claude/skills";
const manifestName = "VENDORED.json";

/** Codex reads `.agents/skills`, so it must lead to the same copies. */
const codexLink = ".agents/skills";
const codexTarget = "../.claude/skills";

const manifestKeys = ["source", "tag", "commit", "path", "files"];
const commitId = /^[a-f0-9]{40}$/u;
const sha256 = /^[a-f0-9]{64}$/u;
/** Names joined by `/`. No name starts with a dot, so none is `..`. */
const relativePath = /^\w[\w.-]*(?:\/\w[\w.-]*)*$/u;

/** The skills that an agent writing Hodos code must be able to read. */
const requiredSkills = [
  "decision-core-architecture",
  "exact-and-total",
  "readable-functional-code",
  "test-first",
];

/** Checks the full relative target of the Codex link. */
export const matchesCodexTarget = (target: string, separator = sep): boolean =>
  slashPath(target, separator) === codexTarget;

/**
 * Reads the manifest into a digest for each file. It refuses a duplicate or
 * unknown key, a malformed digest or path, and a missing required skill.
 */
export const parseManifest = (text: string): ReadonlyMap<string, string> => {
  const value = strictJson(text);
  if (!record(value, manifestKeys) || !hasOrigin(value)) {
    throw new Error("invalid skills manifest");
  }
  const files = digestsIn(value["files"]);
  const isAbsent = (skill: string) => !files.has(`${skill}/SKILL.md`);
  const absent = requiredSkills.filter(isAbsent);
  if (absent.length > 0) {
    throw new Error("missing required skills: " + absent.join(", "));
  }
  return files;
};

/**
 * Checks that the vendored skills are exactly the files of their manifest,
 * and returns how many there are. It cannot tell whether the manifest
 * matches the release it names.
 */
export const verifySkills = (root: string): number => {
  const base = join(root, skillsDirectory);
  if (!lstatSync(base).isDirectory()) {
    throw new Error("nonregular skills directory: " + base);
  }
  verifyCodexLink(root);
  const expected = parseManifest(
    readFileSync(join(base, manifestName), "utf8"),
  );
  const present = filesUnder(base).filter(path => path !== manifestName);
  const isMissing = (path: string) => !present.includes(path);
  const missing = [...expected.keys()].filter(isMissing);
  if (missing.length > 0) {
    throw new Error("missing skill files: " + missing.join(", "));
  }
  present.forEach(path => verifyFile(base, path, expected.get(path)));
  return present.length;
};

const isText = (value: unknown): boolean =>
  typeof value === "string" && value.length > 0;

const hasOrigin = (value: Record<string, unknown>): boolean =>
  isText(value["source"])
  && isText(value["tag"])
  && isText(value["path"])
  && typeof value["commit"] === "string"
  && commitId.test(value["commit"]);

const digestsIn = (value: unknown): ReadonlyMap<string, string> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("invalid skills manifest files");
  }
  return new Map(Object.entries(value).map(digestEntry));
};

const digestEntry = ([path, digest]: [string, unknown]): [string, string] => {
  const isValid = relativePath.test(path) && typeof digest === "string";
  if (!isValid || !sha256.test(digest)) {
    throw new Error("invalid skills manifest file: " + path);
  }
  return [path, digest];
};

const verifyCodexLink = (root: string): void => {
  const link = join(root, codexLink);
  const isLink = lstatSync(link).isSymbolicLink();
  if (!isLink || !matchesCodexTarget(readlinkSync(link))) {
    throw new Error(`Codex skills link must be ${codexTarget}: ${link}`);
  }
};

/** Every file below a directory. Anything but files and folders fails. */
const filesUnder = (base: string): ReadonlyArray<string> => {
  const pathOf = (entry: Dirent) =>
    pathFromRoot(base, join(entry.parentPath, entry.name));
  const entries = readdirSync(base, { recursive: true, withFileTypes: true });
  const isIrregular = (entry: Dirent) =>
    !entry.isFile() && !entry.isDirectory();
  const irregular = entries.filter(isIrregular).map(pathOf);
  if (irregular.length > 0) {
    throw new Error("nonregular skill entry: " + irregular.join(", "));
  }
  return entries.filter(entry => entry.isFile()).map(pathOf);
};

const verifyFile = (
  base: string,
  path: string,
  expected: string | undefined,
): void => {
  if (expected === undefined) throw new Error("extra skill file: " + path);
  const bytes = readFileSync(join(base, path));
  if (createHash("sha256").update(bytes).digest("hex") !== expected) {
    throw new Error("skill digest mismatch: " + path);
  }
};
