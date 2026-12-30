import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import type { Dirent } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import type { Answer, DiskRequest } from "./windows-observations.fixtures.ts";
import { units } from "./windows-observations.fixtures.ts";

/** Node sees the same name units as the request to PowerShell. */
export const observeNode = async (request: DiskRequest): Promise<Answer> => {
  assert.deepEqual(readdirSync(request.directory), [], request.id);
  const name = String.fromCharCode(...request.name);
  const path = request.directory + "\\" + name;
  const outcome = await make(request, path);
  const entries = readdirSync(request.directory, { withFileTypes: true });
  const listing = entries.map(listed);
  const matchesFile = (entry: Dirent) => entry.name === name && entry.isFile();
  const exactFile = entries.some(matchesFile);
  const content =
    outcome === "created" && exactFile ? readFileSync(path, "utf8") : null;
  return { id: request.id, received: units(name), outcome, listing, content };
};

const make = (request: DiskRequest, path: string): Promise<string> => {
  const attempt =
    request.kind === "file" ? writeFile(path, request.id) : mkdir(path);
  const created = () => "created";
  const refused = (error: unknown) => {
    assert.ok(
      typeof error === "object"
        && error !== null
        && "code" in error
        && typeof error.code === "string",
      String(error),
    );
    return error.code;
  };
  return attempt.then(created, refused);
};

/** The two listing calls use the same unit and entry-kind representation. */
export const listed = (entry: Dirent) => ({
  name: units(entry.name),
  kind: entry.isFile() ? "file" : entry.isDirectory() ? "directory" : "other",
});
