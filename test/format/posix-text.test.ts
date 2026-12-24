import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidPath } from "../../src/format/invalid-path.ts";
import type { AnyPath, Path } from "../../src/domain/path.ts";
import { compose } from "../../src/domain/path.ts";
import type { Result } from "../../src/domain/result.ts";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import { parseLenient } from "../../src/format/posix-lenient.ts";
import { parse } from "../../src/format/posix-parse.ts";
import { render } from "../../src/format/posix-render.ts";
import { name, names, partsOf } from "../domain/fixtures.ts";

type PosixPath = AnyPath<"posix">;
type Reading = Result<PosixPath, InvalidPath<"posix">>;

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];
const endpoints: ReadonlyArray<Endpoint<"posix">> = ["file", "dir"];

/** The path of a reading, which must have succeeded. */
const pathOf = (reading: Reading, message: string) => {
  assert.ok("success" in reading, message + JSON.stringify(reading));
  return reading.success;
};

/** What a reading holds, short enough to compare. */
const outcomeOf = (reading: Reading) =>
  "success" in reading
    ? { text: render(reading.success) }
    : { failure: reading.failure };

const directory = (texts: ReadonlyArray<string>) =>
  posix.directory(names(posix, texts));
const file = (text: string) => posix.file(name(posix, text));

await test("render writes each kind of POSIX path", () => {
  const cases: ReadonlyArray<readonly [PosixPath, string]> = [
    [posix.empty, "./"],
    [posix.root, "/"],
    [directory(["a", "b"]), "a/b/"],
    [compose(directory(["a"]), file("b")), "a/b"],
    [compose(posix.root, directory(["a", "b"])), "/a/b/"],
    [compose(compose(posix.root, directory(["a"])), file("b")), "/a/b"],
    [file("a\\b"), "a\\b"],
    [file("..."), "..."],
    [file("-rf"), "-rf"],
    [compose(posix.root, file(" ")), "/ "],
  ];
  for (const [path, text] of cases) assert.equal(render(path), text);
});

/** Every text of up to `length` characters over an alphabet. */
const shortTexts = (alphabet: ReadonlyArray<string>, length: number) => {
  const texts = [""];
  let level = [""];
  for (let size = 1; size <= length; size += 1) {
    const extend = (start: string) => {
      const add = (character: string) => start + character;
      return alphabet.map(add);
    };
    level = level.flatMap(extend);
    texts.push(...level);
  }
  return texts;
};

/** The strict grammar, written apart from the parser as four expressions. */
const word = String.raw`(?!\.{1,2}(?:/|$))[^/\0\p{Surrogate}]+`;
const grammar = {
  rel: {
    file: new RegExp(`^${word}(?:/${word})*$`, "u"),
    dir: new RegExp(`^(?:\\./|(?:${word}/)+)$`, "u"),
  },
  abs: {
    file: new RegExp(`^(?:/${word})+$`, "u"),
    dir: new RegExp(`^/(?:${word}/)*$`, "u"),
  },
};

await test("parse accepts exactly the texts of the grammar, unchanged", () => {
  let accepted = 0;
  const textsToRead = shortTexts(["a", "b", ".", "/"], 6).concat(
    shortTexts(["a", "\n", "/", "\0", "\ud800", "\udc00", "."], 4),
  );
  for (const text of textsToRead) {
    for (const anchor of anchors) {
      for (const endpoint of endpoints) {
        const label = [anchor, endpoint, JSON.stringify(text)].join(" ");
        const reading = parse(anchor, endpoint, text);
        assert.equal(
          "success" in reading,
          grammar[anchor][endpoint].test(text),
          label,
        );
        if ("success" in reading) {
          accepted += 1;
          const { texts, ...ends } = partsOf(reading.success);
          assert.deepEqual(ends, { target: "posix", anchor, endpoint }, label);
          assert.equal(texts.includes(""), false, label);
          assert.equal(render(reading.success), text, label);
          assert.deepEqual(
            parseLenient(anchor, endpoint, text),
            reading,
            label,
          );
        }
      }
    }
  }
  assert.ok(accepted > 1000);
});

await test("parse reads back what render writes, names included", () => {
  const words = ["a", "a\\b", " ", "é", "e\u0301", "%2F", "...", ".a", "\n"];
  const paths: Array<PosixPath> = [posix.empty, posix.root];
  for (const first of words) {
    for (const second of words) {
      const inside = compose(directory([first]), file(second));
      paths.push(directory([first, second]), inside);
      paths.push(compose(posix.root, directory([first, second])));
      paths.push(compose(posix.root, inside));
    }
  }
  for (const path of paths) {
    const { anchor, endpoint } = partsOf(path);
    const reading = parse(anchor, endpoint, render(path));
    assert.deepEqual(partsOf(pathOf(reading, "refused ")), partsOf(path));
  }
});

const expected = {
  rel: { _tag: "WrongAnchor", expected: "rel" },
  abs: { _tag: "WrongAnchor", expected: "abs" },
  file: { _tag: "WrongEndpoint", expected: "file" },
  dir: { _tag: "WrongEndpoint", expected: "dir" },
} satisfies Record<string, InvalidPath<"posix">>;
const invalidRoot: InvalidPath<"posix"> = { _tag: "InvalidRoot" };
const emptyAt = (position: number): InvalidPath<"posix"> => ({
  _tag: "InvalidName",
  position,
  reason: { _tag: "EmptySegment" },
});
const dotAt = (position: number, text: "." | ".."): InvalidPath<"posix"> => ({
  _tag: "InvalidName",
  position,
  reason: { _tag: "DotSegment", text },
});

type Refusal = readonly [
  Anchor,
  Endpoint<"posix">,
  string,
  InvalidPath<"posix">,
];

/** Texts that both readers refuse, for the same reason. */
const refusals: ReadonlyArray<Refusal> = [
  ["rel", "file", "/a", expected.rel],
  ["abs", "file", "a", expected.abs],
  ["abs", "dir", "", expected.abs],
  ["rel", "file", "a/", expected.file],
  ["abs", "file", "/", expected.file],
  ["rel", "file", "./", expected.file],
  ["rel", "dir", "", expected.dir],
  ["rel", "file", "", emptyAt(0)],
  ["abs", "file", "//a", invalidRoot],
  ["abs", "dir", "//", invalidRoot],
  ["abs", "file", "///a", invalidRoot],
  ["rel", "file", "//a", invalidRoot],
  ["rel", "file", "//a/\0/", invalidRoot],
  ["rel", "file", "/a/\0/", expected.rel],
  ["rel", "file", "a/\0/", expected.file],
  ["abs", "dir", "/./", dotAt(0, ".")],
  ["rel", "dir", "a/./", dotAt(1, ".")],
  [
    "rel",
    "file",
    "a/\0\ud800/..",
    {
      _tag: "InvalidName",
      position: 1,
      reason: { _tag: "UnpairedSurrogate", index: 1 },
    },
  ],
  ["rel", "file", "../a", dotAt(0, "..")],
  ["abs", "dir", "/a/../", dotAt(1, "..")],
  ["rel", "file", "a/./b", dotAt(1, ".")],
  ["rel", "file", ".", dotAt(0, ".")],
  [
    "rel",
    "file",
    "a/b/c\0",
    {
      _tag: "InvalidName",
      position: 2,
      reason: { _tag: "ForbiddenCharacter", index: 1 },
    },
  ],
  [
    "rel",
    "file",
    "a/\ud800",
    {
      _tag: "InvalidName",
      position: 1,
      reason: { _tag: "UnpairedSurrogate", index: 0 },
    },
  ],
];

await test("both readers refuse a bad text for the exact reason", () => {
  for (const [anchor, endpoint, text, failure] of refusals) {
    for (const read of [parse, parseLenient]) {
      assert.deepEqual(
        outcomeOf(read(anchor, endpoint, text)),
        { failure },
        JSON.stringify(text),
      );
    }
  }
});

type Respelling = readonly [
  Anchor,
  Endpoint<"posix">,
  string,
  string,
  InvalidPath<"posix">,
];

/** Texts that only the lenient reader accepts, and how it reads them. */
const respellings: ReadonlyArray<Respelling> = [
  ["rel", "dir", "src/lib", "src/lib/", expected.dir],
  ["abs", "dir", "/src", "/src/", expected.dir],
  ["rel", "dir", ".", "./", expected.dir],
  ["rel", "file", "src//lib", "src/lib", emptyAt(1)],
  ["abs", "file", "/src///lib", "/src/lib", emptyAt(1)],
  ["rel", "dir", "src//", "src/", emptyAt(1)],
  ["rel", "file", "./a", "a", dotAt(0, ".")],
  ["rel", "dir", "./a/", "a/", dotAt(0, ".")],
  ["rel", "file", ".//a", "a", dotAt(0, ".")],
  ["rel", "dir", ".//", "./", dotAt(0, ".")],
  ["rel", "dir", "././", "./", dotAt(0, ".")],
  ["rel", "dir", "./.", "./", expected.dir],
];

await test("only parseLenient accepts the listed spellings", () => {
  for (const [anchor, endpoint, text, out, failure] of respellings) {
    const label = JSON.stringify(text);
    assert.deepEqual(
      outcomeOf(parse(anchor, endpoint, text)),
      { failure },
      label,
    );
    assert.deepEqual(
      outcomeOf(parseLenient(anchor, endpoint, text)),
      { text: out },
      label,
    );
  }
});

await test("parseLenient drops one leading dot and no more", () => {
  for (const [text, failure] of [
    ["././a", dotAt(0, ".")],
    ["./../a", dotAt(0, "..")],
    ["a//./b", dotAt(1, ".")],
    ["a//../b", dotAt(1, "..")],
  ] satisfies Array<[string, InvalidPath<"posix">]>) {
    assert.deepEqual(
      outcomeOf(parseLenient("rel", "file", text)),
      { failure },
      text,
    );
  }
});

/** Joins two rendered paths, where `./` stands for no names. */
const joinTexts = (base: string, child: string) => {
  const start = base === "./" ? "" : base;
  const end = child === "./" ? "" : child;
  return start + end === "" ? "./" : start + end;
};

await test("rendering a joined path joins the rendered paths", () => {
  const words = [[], ["a"], ["a", "b"], ["b", "a", "a"]];
  const directories = words.map(directory);
  const absolute = (path: Path<"posix", "rel", "dir">) =>
    compose(posix.root, path);
  const children = [
    ...directories,
    file("f"),
    compose(directory(["a"]), file("f")),
  ];
  for (const base of [...directories, ...directories.map(absolute)]) {
    for (const child of children) {
      assert.equal(
        render(compose(base, child)),
        joinTexts(render(base), render(child)),
      );
    }
  }
});
