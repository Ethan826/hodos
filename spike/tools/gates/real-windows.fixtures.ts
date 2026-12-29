import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { win32 } from "../../src/facade/index.ts";
import {
  cases,
  longName,
  verifyAnswers,
  verifyNames,
} from "./windows-cases.fixtures.ts";
import type { Request } from "./windows-cases.fixtures.ts";
import {
  expectedLines,
  observeCodePages,
} from "./windows-code-pages.fixtures.ts";
import { isDevicePath, observeBareNames } from "./windows-devices.fixtures.ts";
import { observeNode } from "./windows-node.fixtures.ts";
import {
  compareAnswer,
  compareTrialListing,
  diskRequest,
  units,
} from "./windows-observations.fixtures.ts";
import type { Answer } from "./windows-observations.fixtures.ts";
import {
  makeReadings,
  verifyNodeReadings,
} from "./windows-rendered.fixtures.ts";
import type { Reading } from "./windows-rendered.fixtures.ts";

const script = fileURLToPath(new URL("./real-windows.ps1", import.meta.url));
const cleanupScript = fileURLToPath(
  new URL("./remove-windows-root.ps1", import.meta.url),
);
const listingScript = fileURLToPath(
  new URL("./windows-trial-listings.fixtures.ts", import.meta.url),
);

const run = async (root: string, context: TestContext) => {
  for (const request of cases) {
    const disk = diskRequest(root, request);
    if (request.text !== longName) {
      assert.ok(
        disk.directory.length + 1 + request.text.length <= 259,
        JSON.stringify(request),
      );
    }
  }
  const usesNode = (request: Request) => request.operation.startsWith("node");
  const usesDotnet = (request: Request) =>
    request.operation.startsWith("dotnet");
  const node = cases.filter(usesNode);
  const dotnet = cases.filter(usesDotnet);
  for (const request of cases) {
    mkdirSync(diskRequest(root, request).directory, { recursive: true });
  }
  const nodeAnswers: Array<Answer> = [];
  for (const request of node) {
    nodeAnswers.push(await observeNode(diskRequest(root, request)));
  }
  const readings = makeReadings(root);
  verifyNodeReadings(readings);
  const dotnetAnswers = powershell(root, dotnet, readings);
  await compare(context, node, nodeAnswers);
  await compare(context, dotnet, dotnetAnswers.names);
  await compare(context, dotnet, dotnetAnswers.listings, compareTrialListing);
};

const identity = (value: unknown): { readonly id: string } => {
  assert.ok(typeof value === "object" && value !== null && "id" in value);
  assert.ok(typeof value.id === "string");
  return { id: value.id };
};

const compare = async (
  context: TestContext,
  requests: ReadonlyArray<Request>,
  answers: ReadonlyArray<unknown>,
  check = compareAnswer,
) => {
  const identities = answers.map(identity);
  verifyAnswers(requests, identities);
  for (const request of requests) {
    const matches = (answer: { readonly id: string }) =>
      answer.id === request.id;
    const index = identities.findIndex(matches);
    await context.test(JSON.stringify(request), () => {
      check(request, answers[index]);
    });
  }
};

const powershell = (
  root: string,
  requests: ReadonlyArray<Request>,
  readings: ReadonlyArray<Reading>,
) => {
  const input = root + "\\requests.json";
  const output = root + "\\answers.json";
  const listingOutput = root + "\\trial-listings.json";
  const disk = (request: Request) => diskRequest(root, request);
  const read = (reading: Reading) => ({
    id: reading.id,
    name: units(reading.text),
  });
  writeFileSync(
    input,
    JSON.stringify({
      names: requests.map(disk),
      reads: readings.map(read),
    }),
  );
  const result = spawnSync(
    "pwsh",
    [
      "-NoProfile",
      "-NonInteractive",
      "-File",
      script,
      input,
      output,
      root,
      process.execPath,
      listingScript,
      listingOutput,
    ],
    { encoding: "utf8" },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  console.log(result.stdout);
  const answer: unknown = JSON.parse(readFileSync(output, "utf8"));
  assert.ok(typeof answer === "object" && answer !== null);
  assert.ok("names" in answer && Array.isArray(answer.names));
  assert.ok("reads" in answer && "locations" in answer);
  verifyReadings(root, readings, answer.reads, answer.locations);
  const listings: unknown = JSON.parse(readFileSync(listingOutput, "utf8"));
  assert.ok(Array.isArray(listings));
  const names: ReadonlyArray<unknown> = answer.names;
  const trialListings: ReadonlyArray<unknown> = listings;
  return { names, listings: trialListings };
};

const verifyReadings = (
  root: string,
  readings: ReadonlyArray<Reading>,
  actual: unknown,
  locations: unknown,
) => {
  assert.ok(Array.isArray(actual));
  for (const answer of actual) {
    const value: unknown = answer;
    assert.ok(typeof value === "object" && value !== null);
    assert.ok("received" in value && "fullPath" in value);
    assert.deepEqual(
      value.fullPath,
      value.received,
      "Path.GetFullPath changed the received text",
    );
  }
  const expectedReading = (reading: Reading) => ({
    id: reading.id,
    received: units(reading.text),
    fullPath: units(reading.text),
    content: reading.content,
  });
  const expected = readings.map(expectedReading);
  assert.deepEqual(actual, expected);
  assert.deepEqual(locations, [
    units(root + "\\first\\docs"),
    units(root + "\\second\\docs"),
    units("C:\\docs"),
    units("D:\\docs"),
  ]);
};

/**
 * The after hook runs cleanup even when observations fail. A separate
 * PowerShell process removes the root using the `\\?\` path prefix to
 * preserve trailing dots and spaces. Check that the root is gone.
 */
const removeRoot = (root: string) => {
  const result = spawnSync(
    "pwsh",
    ["-NoProfile", "-NonInteractive", "-File", cleanupScript, root],
    { encoding: "utf8" },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(!existsSync(root), "Cleanup left " + root);
};

await test("Windows lexical admission agrees with the declared names", () => {
  verifyNames();
});

await test("Windows creates, lists and opens expected names", async context => {
  assert.equal(process.platform, "win32", "check:windows requires Windows");
  console.log("Node " + process.version);
  // A short fresh directory on C: leaves room for the 200-unit name.
  const directory = mkdtempSync("C:\\hodos-");
  const cleanup = () => {
    removeRoot(directory);
  };
  context.after(cleanup);
  const root = realpathSync.native(directory);
  assert.ok(root.startsWith("C:\\"), root);
  assert.ok(!root.includes("~"), root);
  await run(root, context);
});

await test("Hodos refuses every name Windows resolves to a device", () => {
  assert.equal(process.platform, "win32", "check:windows requires Windows");
  const observed = observeBareNames();
  console.log(JSON.stringify(observed, undefined, 2));
  const devices = observed
    .filter(([, path]) => isDevicePath(path))
    .map(([name]) => name);
  assert.ok(devices.includes("NUL"), "The probe no longer finds devices");
  const isAccepted = (name: string) => win32.safeSegment(name).success;
  assert.deepEqual(devices.filter(isAccepted), []);
});

await test("the table has every character that Windows replaces", () => {
  assert.equal(process.platform, "win32", "check:windows requires Windows");
  const { pages, replaced } = observeCodePages();
  console.log(String(pages.length) + " code pages");
  assert.ok(pages.includes("page 1253"), "The probe no longer finds pages");
  assert.deepEqual([...replaced].sort(), [...expectedLines()].sort());
});
