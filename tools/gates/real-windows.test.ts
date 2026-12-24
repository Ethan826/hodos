import assert from "node:assert/strict";
import { test } from "node:test";
import { attacks } from "../../test/facade/attacks.ts";
import {
  cases,
  excludedNames,
  fixedNames,
  generatedNames,
  verifyAnswers,
  verifyNames,
} from "./windows-cases.fixtures.ts";
import { refusalRows } from "./windows-refusals.fixtures.ts";
import type { Name, Request } from "./windows-cases.fixtures.ts";
import type { RefusalRow } from "./windows-refusals.fixtures.ts";

const refusedName = (name: Name) => !name.accepted;
const textOf = (name: Name) => name.text;
const rowName = (row: RefusalRow) => row.name;
const requestId = (request: Request) => request.id;
const operationOf = (request: Request) => request.operation;

await test("every refused name has exactly one evidence row", () => {
  verifyNames();
  const refused = fixedNames.filter(refusedName);
  assert.deepEqual(
    new Set(refusalRows.map(rowName)),
    new Set(refused.map(textOf)),
  );
  assert.equal(refusalRows.length, refused.length);
});

await test("all A01 names and all generated names reach the cases", () => {
  for (const group of attacks.names) {
    for (const attack of group.attacks) {
      const matches = (name: Name) => name.text === attack.text;
      assert.ok(fixedNames.some(matches), JSON.stringify(attack.text));
    }
  }
  assert.equal(generatedNames.length, 300);
  assert.equal(fixedNames.length, 198);
  assert.equal(new Set(generatedNames.map(textOf)).size, 300);
  assert.equal(cases.length, (fixedNames.length + 300 - 1) * 4);
  assert.equal(new Set(cases.map(requestId)).size, cases.length);
  for (const name of [...fixedNames, ...generatedNames]) {
    const matchesName = (request: Request) => request.text === name.text;
    const matches = cases.filter(matchesName);
    const expected = excludedNames.includes(name.text)
      ? []
      : ["dotnet-directory", "dotnet-file", "node-directory", "node-file"];
    assert.deepEqual(
      matches.map(operationOf).sort(),
      expected,
      JSON.stringify(name.text),
    );
    for (const request of matches) {
      assert.equal(request.accepted, name.accepted, JSON.stringify(request));
    }
  }
});

await test("only the dangerous NTFS index name is excluded", () => {
  assert.deepEqual(excludedNames, [":$i30:$bitmap"]);
  const excluded = (request: Request) => excludedNames.includes(request.text);
  assert.equal(cases.some(excluded), false);
});

await test("answer identities must match the complete request set", () => {
  const answer = (request: Request) => ({ id: request.id });
  const answers = cases.map(answer);
  verifyAnswers(cases, answers);
  assert.throws(() => {
    verifyAnswers(cases, answers.slice(1));
  });
  assert.throws(() => {
    verifyAnswers(cases, [...answers, { id: "extra" }]);
  });
  assert.throws(() => {
    verifyAnswers(cases, [...answers, ...answers]);
  });
});
