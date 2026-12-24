import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

/** An application that consumes one exported value. */
const importing = (name: string) =>
  `import { ${name} } from ${facadeModule}\nconsole.log(${name})`;

/** Common name admission markers. */
const faults = ["EmptySegment", "ForbiddenCharacter", "UnpairedSurrogate"];
/** Native and URL endpoint vocabulary markers. */
const endpoints = ['"dir"', '"file"', '"trailingSlash"', '"noTrailingSlash"'];
/** The opaque path representation marker. */
const paths = ["hodos/Path"];
/** The sealed starting location marker. */
const start = "hodos/Start";
/** Windows name admission markers. */
const windowsRules = ["CONIN", "TrailingDotOrSpace", "ReservedName"];
/** Windows share admission markers. */
const shareRules = ["InvalidServer", "InvalidShareName", "[pP][iI][pP][eE]"];
/** Native reader error markers. */
const readerFaults = ["InvalidRoot", "WrongAnchor", "WrongEndpoint"];
/** The POSIX forbidden character pattern. */
const posixRule = "[/\\0]";
/** The URL ASCII admission marker. */
const urlRule = "\\p{ASCII}";
/** The URL forbidden character pattern. */
const urlSpecific = "[/\\\\]|(?=\\p{ASCII})";
/** Literal spellings as emitted by the Bun bundle, including quotes. */
const posixEmptyDirectory = JSON.stringify("./");
/** Both spelling literals are needed by the POSIX reader and writer. */
const posixSpelling = [JSON.stringify("/"), posixEmptyDirectory];
/** Both spelling literals are needed by the Windows reader and writer. */
const windowsSpelling = [JSON.stringify("\\"), JSON.stringify(".\\")];
/** Functions that do not read or write native text need neither spelling. */
const nativeSpellings = [...posixSpelling, ...windowsSpelling];
/** URL format markers, each controlled by a URL member bundle. */
const urlReading = ["decodeURIComponent", "InvalidEncoding"];
const urlLeniency = ["urlLeadingDot", "lenientRaw"];
const urlText = ["encodeURIComponent", ...urlReading, ...urlLeniency];
/** Admission markers for every target. */
const allRules = [
  ...faults,
  posixRule,
  urlRule,
  ...windowsRules,
  ...shareRules,
];
/** Windows root reader markers. */
const rootReaders = ["drivePrefix", "shareThenRest", "isDriveLetter"];
/** Windows root construction and reading markers. */
const windowsRoots = ["driveStart", "shareStart", ...rootReaders];
/** All root construction and reading markers. */
const rootConstructors = ["singleRoot", ...windowsRoots];
/** Rules excluded from a rendering or representation-only bundle. */
const unrelated = [...allRules, ...readerFaults, ...rootConstructors];
/** All format and admission markers excluded from a general operation. */
const withoutText = [...unrelated, ...nativeSpellings];
/** Operations that also need no function composition helper. */
const withoutTextOrPipe = [...withoutText, "function pipe"];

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
  { name: "append", keeps: paths, drops: [...withoutTextOrPipe, ...endpoints] },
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

/** Constructors that consume only admitted values or need no input. */
const constructors = [
  "posix.directory",
  "posix.file",
  "url.directory",
  "url.file",
  "posix.empty",
  "posix.root",
  "url.empty",
  "url.root",
  "win32.directory",
  "win32.file",
  "win32.empty",
  "win32.drive",
];
/** A constructor keeps the path representation and its own root maker. */
const constructorCase = (name: string) => {
  const keepRoot = name.endsWith(".root") ? "singleRoot" : "driveStart";
  const requiredRoots =
    name.endsWith(".root") || name === "win32.drive" ? [keepRoot] : [];
  const unusedRoot = (root: string) => !requiredRoots.includes(root);
  return {
    name,
    keeps: [...paths, start, ...requiredRoots],
    drops: [
      ...allRules,
      ...readerFaults,
      ...nativeSpellings,
      "function pipe",
      ...rootConstructors.filter(unusedRoot),
    ],
  };
};
/** The keep and drop markers for each individual namespace member. */
const members = [
  ...constructors.map(constructorCase),
  {
    name: "posix.render",
    keeps: [...paths, start, ...posixSpelling],
    drops: [...unrelated, '"trailingSlash"', ...windowsSpelling],
  },
  {
    name: "posix.segment",
    keeps: [...faults, posixRule],
    drops: [
      ...paths,
      ...readerFaults,
      ...endpoints,
      urlRule,
      ...windowsRules,
      ...shareRules,
      ...rootConstructors,
      start,
      ...nativeSpellings,
    ],
  },
  {
    name: "posix.parse",
    keeps: [
      ...faults,
      ...readerFaults,
      ...paths,
      ...posixSpelling,
      start,
      "singleRoot",
    ],
    drops: [
      '"trailingSlash"',
      "{2,}",
      urlRule,
      ...windowsRules,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
    ],
  },
  {
    name: "posix.parseLenient",
    keeps: [...readerFaults, "{2,}", ...posixSpelling, start, "singleRoot"],
    drops: [
      '"trailingSlash"',
      urlRule,
      ...windowsRules,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
    ],
  },
  {
    name: "url.segment",
    keeps: [...faults, urlRule, urlSpecific],
    drops: [
      ...paths,
      ...readerFaults,
      ...endpoints,
      posixRule,
      ...windowsRules,
      ...shareRules,
      ...rootConstructors,
      start,
      ...nativeSpellings,
    ],
  },
  {
    name: "url.render",
    keeps: [
      ...paths,
      start,
      ...posixSpelling,
      "encodeURIComponent",
      '"trailingSlash"',
    ],
    drops: [
      ...unrelated,
      ...windowsSpelling,
      '"dir"',
      '"file"',
      ...urlReading,
      ...urlLeniency,
    ],
  },
  {
    name: "url.parse",
    keeps: [
      ...faults,
      ...readerFaults,
      ...paths,
      ...posixSpelling,
      urlSpecific,
      ...urlReading,
      "encodeURIComponent",
      '"noTrailingSlash"',
    ],
    drops: [
      posixRule,
      ...windowsRules,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
      ...urlLeniency,
      '"dir"',
      '"file"',
      "{2,}",
    ],
  },
  {
    name: "url.parseLenient",
    keeps: [
      ...readerFaults,
      ...posixSpelling,
      urlSpecific,
      ...urlReading,
      ...urlLeniency,
      '"noTrailingSlash"',
    ],
    drops: [
      posixRule,
      ...windowsRules,
      ...shareRules,
      ...windowsRoots,
      ...windowsSpelling,
      '"dir"',
      '"file"',
      "{2,}",
    ],
  },
  {
    name: "posix.directoryFrom",
    keeps: [...faults, ...paths, start, posixRule],
    drops: [
      ...readerFaults,
      urlRule,
      ...windowsRules,
      ...shareRules,
      ...rootConstructors,
      ...nativeSpellings,
    ],
  },
  {
    name: "url.directoryFrom",
    keeps: [...faults, ...paths, start, urlRule, urlSpecific],
    drops: [
      ...readerFaults,
      posixRule,
      ...windowsRules,
      ...shareRules,
      ...rootConstructors,
      ...nativeSpellings,
    ],
  },
  {
    name: "win32.render",
    keeps: [...paths, start, ...windowsSpelling],
    drops: [...unrelated, '"trailingSlash"', ...posixSpelling],
  },
  {
    name: "win32.rootOf",
    keeps: [...paths, start, "function pipe"],
    drops: [...withoutText, ...endpoints],
  },
  {
    name: "win32.segment",
    keeps: [...faults, ...windowsRules],
    drops: [
      ...paths,
      ...readerFaults,
      ...endpoints,
      posixRule,
      urlSpecific,
      ...shareRules,
      ...rootConstructors,
      start,
      ...nativeSpellings,
    ],
  },
  {
    name: "win32.directoryFrom",
    keeps: [...faults, ...windowsRules, ...paths, start],
    drops: [
      ...readerFaults,
      posixRule,
      urlSpecific,
      ...shareRules,
      ...rootConstructors,
      ...nativeSpellings,
    ],
  },
  {
    name: "win32.share",
    keeps: [...faults, ...windowsRules, ...shareRules, start, "shareStart"],
    drops: [
      ...readerFaults,
      posixRule,
      urlSpecific,
      "singleRoot",
      "driveStart",
      ...rootReaders,
      ...nativeSpellings,
    ],
  },
  {
    name: "win32.parse",
    keeps: [
      ...shareRules,
      ...windowsRules,
      ...readerFaults,
      ...windowsSpelling,
      start,
      ...windowsRoots,
    ],
    drops: [
      posixRule,
      urlSpecific,
      '"trailingSlash"',
      "{2,}",
      "singleRoot",
      posixEmptyDirectory,
    ],
  },
  {
    name: "win32.parseLenient",
    keeps: [
      ...shareRules,
      ...windowsRules,
      ...readerFaults,
      "{2,}",
      ...windowsSpelling,
      start,
      ...windowsRoots,
    ],
    drops: [
      posixRule,
      urlSpecific,
      '"trailingSlash"',
      "singleRoot",
      posixEmptyDirectory,
    ],
  },
  {
    name: "posix.fromWin32",
    keeps: [...paths, start],
    drops: [...withoutTextOrPipe, ...endpoints],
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

await test("a bundle of the whole library leaves out the instances", context => {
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
