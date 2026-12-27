import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { facade, repository } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

const routesFile = "src/facade/routes/index.ts";
const routesModule = JSON.stringify(join(repository, routesFile));

/** Texts of the routes, and the export that each one is for. */
const markers = {
  description: "InvalidParameterName",
  conversion: "hodos/Conversion",
  reader: "UnknownParameter",
  writer: "UndeclaredValue",
  pattern: "NoCommonPattern",
  sentence: "The URL is not spelled as Hodos writes it.",
  date: "toISOString",
  faults: '"changed"',
  message: "Hodos refused the input: ",
};
type Marker = keyof typeof markers;
const allMarkers: ReadonlyArray<Marker> = [
  "description",
  "conversion",
  "reader",
  "writer",
  "pattern",
  "sentence",
  "date",
  "faults",
  "message",
];

/** The markers in a bundle of a program that uses one name. */
const markersIn = (code: string): ReadonlyArray<Marker> =>
  allMarkers.filter(marker => code.includes(markers[marker]));

const using = (name: string, module: string) =>
  `import * as library from ${module}\nconsole.log(library${name})`;

/** The files that an entry imports, its imports of types included. */
const filesOf = (entry: string) => {
  const { options } = projectConfig("tsconfig.json");
  const program = ts.createProgram([join(repository, entry)], options);
  return program
    .getSourceFiles()
    .filter(file => !file.fileName.includes("/node_modules/"))
    .map(file => pathFromRoot(repository, file.fileName));
};

await test("the main entry has nothing of the routes", context => {
  assert.deepEqual(markersIn(bundle(context, using("", facadeModule))), [
    "message",
  ]);
  const control = bundle(context, using("", routesModule));
  assert.deepEqual(markersIn(control), allMarkers);
});

await test("the main entry imports no file of the routes", () => {
  const isOfRoutes = (path: string) => /route|conversion|query/.test(path);
  assert.deepEqual(filesOf(facade).filter(isOfRoutes), []);
  assert.ok(filesOf(routesFile).filter(isOfRoutes).length > 20);
});

const alone: ReadonlyArray<readonly [string, ReadonlyArray<Marker>]> = [
  ["integer", ["conversion"]],
  ["instant", ["conversion", "date"]],
  ["param", []],
  ["describeFailure", ["description", "reader", "writer", "pattern"]],
  ["route", ["description", "conversion", "message"]],
  ["safeRoute", ["description", "conversion"]],
  ["withTrailingSlash", ["message"]],
  ["pattern", ["pattern", "message"]],
  ["parts", ["message"]],
  ["safeRender", ["writer"]],
  ["safeParseLenient", ["reader"]],
  ["safeParse", ["reader", "writer"]],
];

for (const [name, kept] of alone) {
  await test(`a bundle of ${name} alone leaves out the rest`, context => {
    const code = bundle(
      context,
      `import { ${name} } from ${routesModule}\nconsole.log(${name})`,
    );
    const expected = name === "describeFailure" ? [...kept, "sentence"] : kept;
    assert.deepEqual([...markersIn(code)].sort(), [...expected].sort());
  });
}
