import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { listed } from "./windows-node.fixtures.ts";

/** Repeat the trial's Node listing after .NET has made each name. */
const observe = (request: unknown) => {
  assert.ok(typeof request === "object" && request !== null);
  assert.ok("id" in request && typeof request.id === "string");
  assert.ok("directory" in request && typeof request.directory === "string");
  const entries = readdirSync(request.directory, { withFileTypes: true });
  return {
    id: request.id,
    listing: entries.map(listed),
  };
};

const [input, output] = process.argv.slice(2);
assert.ok(input !== undefined && output !== undefined);
const requests: unknown = JSON.parse(readFileSync(input, "utf8"));
assert.ok(typeof requests === "object" && requests !== null);
assert.ok("names" in requests && Array.isArray(requests.names));
writeFileSync(output, JSON.stringify(requests.names.map(observe)));
