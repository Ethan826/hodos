import assert from "node:assert/strict";
import type { Request } from "./windows-cases.fixtures.ts";
import { longName } from "./windows-cases.fixtures.ts";
import type { Expected } from "./windows-refusals.fixtures.ts";
import { refusalRows } from "./windows-refusals.fixtures.ts";

// Both Windows runners returned these errors in run 51387324277.
const longNameOutcomes: Readonly<Record<Request["operation"], string>> = {
  "dotnet-file": "IOException",
  "dotnet-directory": "IOException",
  "node-file": "ENOENT",
  "node-directory": "EINVAL",
};

/** A file name is carried as UTF-16 units, including lone surrogates. */
export const units = (text: string): ReadonlyArray<number> => {
  const unitAt = (_: unknown, index: number) => text.charCodeAt(index);
  return Array.from({ length: text.length }, unitAt);
};

/** A complete observation, including a read of an exactly named file. */
export interface Answer {
  readonly id: string;
  readonly received: ReadonlyArray<number>;
  readonly outcome: string;
  readonly listing: ReadonlyArray<{
    readonly name: ReadonlyArray<number>;
    readonly kind: string;
  }>;
  readonly content: string | null;
}

/** Requests go to an empty directory, with raw name units. */
export interface DiskRequest {
  readonly id: string;
  readonly directory: string;
  readonly name: ReadonlyArray<number>;
  readonly kind: "file" | "directory";
}

/** The path is concatenated without normalizing any of the name. */
export const diskRequest = (root: string, request: Request): DiskRequest => ({
  id: request.id,
  directory: root + "\\" + request.id + "\\a\\b\\c\\d",
  name: units(request.text),
  kind: request.operation.endsWith("-file") ? "file" : "directory",
});

/** An accepted name must be made exactly, except the named length case. */
export const expectedAnswer = (request: Request): Answer => {
  const expected = observation(request, "direct");
  const listed = (entry: Expected["listing"][number]) => ({
    name: units(entry.name),
    kind: entry.kind,
  });
  const matchesFile = (entry: Expected["listing"][number]) =>
    entry.name === request.text && entry.kind === "file";
  const listing = expected.listing.map(listed);
  const content =
    expected.outcome === "created"
    && listing.length === 1
    && expected.listing.some(matchesFile)
      ? request.id
      : null;
  return {
    id: request.id,
    received: units(request.text),
    outcome: expected.outcome,
    listing,
    content,
  };
};

/** The name, operation and full answer are shown when a check fails. */
export const compareAnswer = (request: Request, answer: unknown) => {
  assert.deepEqual(answer, expectedAnswer(request), JSON.stringify(request));
};

/** Node's listing of a .NET creation must reproduce the trial's listing. */
export const compareTrialListing = (request: Request, answer: unknown) => {
  const expected = observation(request, "trial");
  const listed = (entry: Expected["listing"][number]) => ({
    name: units(entry.name),
    kind: entry.kind,
  });
  assert.deepEqual(
    answer,
    {
      id: request.id,
      listing: expected.listing.map(listed),
    },
    JSON.stringify(request),
  );
};

const observation = (request: Request, view: "direct" | "trial"): Expected => {
  if (request.text === longName) {
    return {
      outcome: longNameOutcomes[request.operation],
      listing: [],
    };
  }
  if (request.accepted) {
    return {
      outcome: "created",
      listing: [
        {
          name: request.text,
          kind: request.operation.endsWith("-file") ? "file" : "directory",
        },
      ],
    };
  }
  const matches = (row: (typeof refusalRows)[number]) =>
    row.name === request.text;
  const row = refusalRows.find(matches);
  assert.ok(row !== undefined, JSON.stringify(request));
  if (view === "direct" && row.directDotnet !== undefined) {
    if (request.operation === "dotnet-file") return row.directDotnet[0];
    if (request.operation === "dotnet-directory") return row.directDotnet[1];
  }
  switch (request.operation) {
    case "dotnet-file":
      return row.observations[0];
    case "node-file":
      return row.observations[1];
    case "dotnet-directory":
      return row.observations[2];
    case "node-directory":
      return row.observations[3];
  }
};
