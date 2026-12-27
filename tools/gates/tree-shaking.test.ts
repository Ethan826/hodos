import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import {
  faults,
  endpoints,
  paths,
  start,
  windowsRules,
  shareRules,
  readerFaults,
  posixRule,
  urlSpecific,
  posixEmptyDirectory,
  posixSpelling,
  windowsSpelling,
  urlText,
  windowsRoots,
  withoutTextOrPipe,
} from "./bundle-markers.fixtures.ts";
import { members } from "./bundle-members.fixtures.ts";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

/** An application that consumes one exported value. */
const importing = (name: string) =>
  `import { ${name} } from ${facadeModule}\nconsole.log(${name})`;

/** What a bundle of one export must hold, and what it must leave out. */
const cases = [
  {
    name: "textOf",
    keeps: ["textOf"],
    drops: [...withoutTextOrPipe, ...endpoints, ...paths],
  },
  {
    name: "segmentsOf",
    keeps: paths,
    drops: [...withoutTextOrPipe, ...endpoints],
  },
  {
    name: "anchorOf",
    keeps: paths,
    drops: [...withoutTextOrPipe, ...endpoints],
  },
  {
    name: "endpointOf",
    keeps: paths,
    drops: [...withoutTextOrPipe, ...endpoints],
  },
  {
    name: "targetOf",
    keeps: paths,
    drops: [...withoutTextOrPipe, ...endpoints],
  },
  { name: "equals", keeps: paths, drops: [...withoutTextOrPipe, ...endpoints] },
  {
    // It refuses a file as its base, so it knows the word for a directory.
    name: "append",
    keeps: [...paths, '"dir"', '"trailingSlash"'],
    drops: [...withoutTextOrPipe, '"file"', '"noTrailingSlash"'],
  },
  {
    name: "posix",
    keeps: [
      ...faults,
      ...paths,
      start,
      "singleRoot",
      ...posixSpelling,
      ...windowsRules,
      '"dir"',
      '"file"',
    ],
    drops: [
      '"trailingSlash"',
      '"noTrailingSlash"',
      urlSpecific,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
    ],
  },
  {
    name: "url",
    keeps: [
      ...faults,
      ...readerFaults,
      ...paths,
      start,
      urlSpecific,
      '"trailingSlash"',
      '"noTrailingSlash"',
      ...posixSpelling,
      "singleRoot",
      ...urlText,
      ...windowsRules,
      "function pipe",
    ],
    drops: [
      '"dir"',
      '"file"',
      posixRule,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
    ],
  },
  {
    name: "win32",
    keeps: [
      ...faults,
      ...windowsRules,
      ...shareRules,
      ...readerFaults,
      ...paths,
      start,
      ...windowsRoots,
      ...windowsSpelling,
      '"dir"',
      '"file"',
    ],
    drops: [
      posixRule,
      urlSpecific,
      '"trailingSlash"',
      '"noTrailingSlash"',
      "singleRoot",
      posixEmptyDirectory,
    ],
  },
];

/** Markers of internal instances that no public export calls. */
const instances = [
  "initialValue",
  "optionMonad",
  "resultMonad",
  "ap:",
  "apFrom",
];

/** Each member excludes URL format vocabulary unless it needs it. */
const excludeUrlText = (entry: (typeof cases)[number]) => {
  if (entry.name === "append")
    return { ...entry, drops: [...entry.drops, ...urlText] };
  if (!entry.name.startsWith("url"))
    return {
      ...entry,
      drops: [
        ...entry.drops,
        ...urlText,
        '"trailingSlash"',
        '"noTrailingSlash"',
      ],
    };
  if (
    entry.name === "url"
    || entry.name.startsWith("url.parse")
    || entry.name === "url.render"
  )
    return entry;
  return { ...entry, drops: [...entry.drops, ...urlText, '"dir"', '"file"'] };
};

await test("every excluded bundle marker has a positive control", () => {
  const guarded = [...cases, ...members].map(excludeUrlText).concat([
    { name: "", keeps: instances, drops: [] },
    { name: "", keeps: [], drops: instances },
  ]);
  const kept = guarded.flatMap(({ keeps }) => keeps);
  const exclude = guarded.flatMap(({ drops }) => drops);
  const missingControl = (marker: string) => !kept.includes(marker);
  assert.deepEqual(exclude.filter(missingControl), [], "uncontrolled markers");
});

for (const { name, keeps, drops } of members.map(excludeUrlText)) {
  await test("a bundle of " + name + " alone leaves out the rest", context => {
    const [target = ""] = name.split(".");
    const code = bundle(
      context,
      `import { ${target} } from ${facadeModule}\n` + `console.log(${name})`,
    );
    const isHeld = (text: string) => code.includes(text);
    assert.deepEqual(keeps.filter(isHeld), keeps, "holds what it needs");
    assert.deepEqual(drops.filter(isHeld), [], "holds nothing else");
  });
}

for (const { name, keeps, drops } of cases.map(excludeUrlText)) {
  await test("a bundle of " + name + " leaves out the rest", context => {
    const code = bundle(context, importing(name));
    const isHeld = (text: string) => code.includes(text);
    assert.deepEqual(keeps.filter(isHeld), keeps, "holds what it needs");
    assert.deepEqual(drops.filter(isHeld), [], "holds nothing else");
  });
}

await test("a bundle of the whole library omits the instances", context => {
  const code = bundle(
    context,
    `import * as hodos from ${facadeModule}\nconsole.log(hodos)`,
  );
  const isHeld = (text: string) => code.includes(text);
  assert.ok(isHeld("directoryFrom"));
  assert.deepEqual(instances.filter(isHeld), []);
});

await test("an instance bundle holds the internal markers", context => {
  const domain = join(repository, "src/domain");
  const optionModule = JSON.stringify(join(domain, "option-instances.ts"));
  const resultModule = JSON.stringify(join(domain, "result-instances.ts"));
  const code = bundle(
    context,
    `import { optionMonad, firstSome } from ${optionModule}\n`
      + `import { resultMonad } from ${resultModule}\n`
      + "console.log(optionMonad, firstSome(), resultMonad)",
  );
  const isHeld = (marker: string) => code.includes(marker);
  assert.deepEqual(instances.filter(isHeld), instances);
});
