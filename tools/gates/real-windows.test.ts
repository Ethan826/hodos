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
import {
  bareNames,
  decodeLines,
  encodeTexts,
  isDevicePath,
} from "./windows-devices.fixtures.ts";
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
  assert.equal(fixedNames.length, 201);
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

await test("the names without a folder survive the trip as numbers", () => {
  const lines = encodeTexts(bareNames).replaceAll(";", "\r\n") + "\r\n";
  assert.deepEqual(decodeLines(lines), bareNames);
  for (const name of ["COM0", "LPT0", "CLOCK$", "con\u0131n$"]) {
    assert.ok(bareNames.includes(name), name);
    assert.ok(
      cases.some(request => request.text === name),
      name,
    );
  }
  assert.equal(isDevicePath("\\\\.\\NUL"), true);
  assert.equal(isDevicePath("C:\\work\\report"), false);
});

await test("the Windows probe refuses malformed UTF-16 unit lines", () => {
  for (const output of ["65,,66\n", "65, 66\n", "0x41\n", "65536\n"]) {
    assert.throws(() => decodeLines(output), /invalid UTF-16 unit/i, output);
  }
});
