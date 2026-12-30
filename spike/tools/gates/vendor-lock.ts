import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const directories = ["skills-lint", "tarlatan-limits"];

export function strictJson(text: string): unknown {
  const value: unknown = JSON.parse(text);
  const stack: Array<Set<string> | null> = [];
  for (const [token] of text.matchAll(
    /"(?:\\[\s\S]|[^"\\])*"\s*:?|[{}\[\]]/gu,
  )) {
    if (token === "{") stack.push(new Set());
    else if (token === "[") stack.push(null);
    else if (token === "}" || token === "]") stack.pop();
    else if (token.endsWith(":")) {
      const key: string = JSON.parse(token.slice(0, -1));
      const keys = stack.at(-1);
      if (!keys || keys.has(key)) throw new Error("duplicate JSON key: " + key);
      keys.add(key);
    }
  }
  return value;
}

export function record(
  value: unknown,
  keys: string[],
): value is Record<string, unknown> {
  return (
    typeof value === "object"
    && value !== null
    && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key))
  );
}

export function parseLock(text: string) {
  const value = strictJson(text);
  if (
    !record(value, ["schemaVersion", "bundles"])
    || value["schemaVersion"] !== 1
    || !Array.isArray(value["bundles"])
  )
    throw new Error("invalid vendor lock");
  const bundles = new Map<string, Map<string, string>>();
  for (const item of value["bundles"]) {
    if (
      !record(item, [
        "directory",
        "repository",
        "tag",
        "commit",
        "source",
        "files",
      ])
      || typeof item["directory"] !== "string"
      || !directories.includes(item["directory"])
      || bundles.has(item["directory"])
      || !Array.isArray(item["files"])
      || typeof item["repository"] !== "string"
      || !item["repository"]
      || typeof item["tag"] !== "string"
      || !item["tag"]
      || typeof item["commit"] !== "string"
      || !/^[a-f0-9]{40}$/u.test(item["commit"])
      || typeof item["source"] !== "string"
      || !item["source"]
    )
      throw new Error("invalid vendor bundle");
    const files = new Map<string, string>();
    for (const file of item["files"]) {
      if (
        !record(file, ["path", "sha256"])
        || typeof file["path"] !== "string"
        || !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/u.test(file["path"])
        || files.has(file["path"])
        || typeof file["sha256"] !== "string"
        || !/^[a-f0-9]{64}$/u.test(file["sha256"])
      ) {
        throw new Error("invalid vendor file");
      }
      files.set(file["path"], file["sha256"]);
    }
    if (!files.size) throw new Error("empty vendor bundle");
    bundles.set(item["directory"], files);
  }
  if (bundles.size !== directories.length)
    throw new Error("missing vendor directory");
  return bundles;
}

export function verifyLock(root: string): number {
  const vendor = join(root, "tools/vendor");
  for (const path of [join(root, "tools"), vendor]) {
    if (!lstatSync(path).isDirectory())
      throw new Error("nonregular vendor directory: " + path);
  }
  const lock = join(vendor, "vendor.lock.json");
  if (!lstatSync(lock).isFile()) throw new Error("nonregular vendor lock");
  const bundles = parseLock(
    new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(lock)),
  );
  let count = 0;
  for (const [directory, files] of bundles) {
    const path = join(vendor, directory);
    if (!lstatSync(path).isDirectory())
      throw new Error("nonregular vendor directory: " + path);
    const remaining = new Set(files.keys());
    for (const entry of readdirSync(path)) {
      const file = join(path, entry);
      if (!lstatSync(file).isFile())
        throw new Error("nonregular vendor file: " + file);
      if (!remaining.delete(entry))
        throw new Error("extra vendor file: " + file);
      const digest = createHash("sha256")
        .update(readFileSync(file))
        .digest("hex");
      if (digest !== files.get(entry))
        throw new Error("vendor digest mismatch: " + file);
      count++;
    }
    if (remaining.size)
      throw new Error(
        "missing vendor files: " + directory + "/" + [...remaining].join(", "),
      );
  }
  return count;
}
