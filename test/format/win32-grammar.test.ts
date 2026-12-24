import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidPath } from "../../src/format/invalid-path.ts";
import type { Result } from "../../src/domain/result.ts";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import { parseLenient } from "../../src/format/win32-lenient.ts";
import { parse } from "../../src/format/win32-parse.ts";
import { render } from "../../src/format/win32-render.ts";
import { rootedPartsOf, shortTexts } from "../domain/fixtures.ts";
import { nameFault, shareFault } from "../domain/win32-name-oracle.ts";

type End = Endpoint<"win32">;
type Fault = InvalidPath<"win32">;
interface Parts {
  readonly target: "win32";
  readonly anchor: Anchor;
  readonly endpoint: End;
  readonly root: Root;
  readonly texts: ReadonlyArray<string>;
}

const capitals = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const letters = capitals + capitals.toLowerCase();
const anchors: ReadonlyArray<Anchor> = ["abs", "rel"];
const endpoints: ReadonlyArray<End> = ["dir", "file"];

/** The parts of a root, written here by hand and not taken from the source. */
type Root =
  | { readonly kind: "relative" }
  | { readonly kind: "drive"; readonly letter: string }
  | { readonly kind: "share"; readonly server: string; readonly share: string };

/** Checks the root shape with string slices and word positions. */
const rootIn = (text: string): { root: Root; rest: string } | undefined => {
  if (text.startsWith("/")) return undefined;
  if (text.charAt(1) === ":" && letters.includes(text.charAt(0))) {
    if (!capitals.includes(text.charAt(0)) || text.charAt(2) !== "\\") {
      return undefined;
    }
    return {
      root: { kind: "drive", letter: text.charAt(0) },
      rest: text.slice(3),
    };
  }
  if (text.startsWith("\\\\")) {
    const [, , server, share, ...remaining] = text.split("\\");
    if (
      server === undefined
      || share === undefined
      || remaining.length === 0
      || shareFault(server, share) !== undefined
    )
      return undefined;
    return {
      root: { kind: "share", server, share },
      rest: remaining.join("\\"),
    };
  }
  if (text.startsWith("\\")) return undefined;
  return { root: { kind: "relative" }, rest: text };
};

/** The canonical grammar, including the precise precedence of its failures. */
const strict = (
  anchor: Anchor,
  endpoint: End,
  text: string,
): Result<Parts, Fault> => {
  const located = rootIn(text);
  if (located === undefined) {
    return { _tag: "Failure", failure: { _tag: "InvalidRoot" } };
  }
  const { root, rest } = located;
  if ((root.kind === "relative" ? "rel" : "abs") !== anchor) {
    return {
      _tag: "Failure",
      failure: { _tag: "WrongAnchor", expected: anchor },
    };
  }
  if ((text.endsWith("\\") ? "dir" : "file") !== endpoint) {
    return {
      _tag: "Failure",
      failure: { _tag: "WrongEndpoint", expected: endpoint },
    };
  }
  const texts = rest.split("\\");
  if (endpoint === "dir") texts.pop();
  if (text === ".\\") texts.splice(0);
  for (const [position, name] of texts.entries()) {
    const reason = nameFault(name);
    if (reason !== undefined) {
      return {
        _tag: "Failure",
        failure: { _tag: "InvalidName", position, reason },
      };
    }
  }
  return {
    _tag: "Success",
    success: { target: "win32", anchor, endpoint, root, texts },
  };
};

/** Ruling 10 implemented as a sequence of character-based transformations. */
const lenientText = (endpoint: End, text: string) => {
  let joined = "";
  let hasName = false;
  for (const unit of text) {
    if (unit === "/" || unit === "\\") {
      if (!hasName || !joined.endsWith("\\")) joined += "\\";
    } else {
      hasName = true;
      joined += unit;
    }
  }
  if (joined.startsWith(".\\") && joined.length > 2) {
    const rest = joined.slice(2);
    if (!(letters.includes(rest.charAt(0)) && rest.charAt(1) === ":")) {
      joined = rest;
    }
  }
  if (letters.includes(joined.charAt(0)) && joined.slice(1, 3) === ":\\") {
    joined = joined.charAt(0).toUpperCase() + joined.slice(1);
  }
  if (
    endpoint === "dir"
    && joined.length > 0
    && !joined.endsWith("\\")
    && !(
      joined.length === 2
      && letters.includes(joined.charAt(0))
      && joined.charAt(1) === ":"
    )
  )
    joined += "\\";
  return joined;
};

const cases = () => {
  const short = shortTexts(["a", ".", " ", "\\", "/", "C:", "c:", "?"], 4);
  const underRoots = (text: string) => [
    text,
    "C:\\" + text,
    "c:/" + text,
    "\\\\s\\d\\" + text,
    "//s/d/" + text,
  ];
  return [
    ...short.flatMap(underRoots),
    "\\\\?\\C:\\",
    "\\\\.\\a\\",
    "\\\\server\\mailſlot\\",
    "\\\\server\\PIPE\\a",
    "\\\\server\\docs",
    "\\\\server\\ipc$\\a",
    "\\\\server\\IPC$1\\a",
    ".\\C:\\",
    ".\\\\server\\docs",
    "a\\..\\b",
    "a\\\\..\\b",
    "a\\😀?",
    "a\\. ",
    "a\\NUL",
    "a\\?\ud800",
    "a\\b\\?\\..",
  ];
};

await test("both Windows readers agree with independent grammar and precedence", () => {
  let accepted = 0;
  for (const text of cases()) {
    for (const anchor of anchors) {
      for (const endpoint of endpoints) {
        const canonical = lenientText(endpoint, text);
        const readers: ReadonlyArray<readonly [typeof parse, string]> = [
          [parse, text],
          [parseLenient, canonical],
        ];
        for (const [read, spelling] of readers) {
          const expected = strict(anchor, endpoint, spelling);
          const actual = read(anchor, endpoint, text);
          const label = JSON.stringify([anchor, endpoint, text, spelling]);
          if ("failure" in expected) {
            assert.deepEqual(actual, expected, label);
          } else {
            accepted += 1;
            assert.ok("success" in actual, label);
            assert.deepEqual(
              rootedPartsOf(actual.success),
              expected.success,
              label,
            );
            assert.equal(render(actual.success), spelling, label);
            const reread = parse(anchor, endpoint, spelling);
            assert.ok("success" in reread, label);
            assert.deepEqual(
              rootedPartsOf(reread.success),
              expected.success,
              label,
            );
          }
        }
      }
    }
  }
  assert.ok(accepted > 1000);
});
