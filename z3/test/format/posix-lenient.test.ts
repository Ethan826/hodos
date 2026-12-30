import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidPath } from "../../src/format/invalid-path.ts";
import type { Anchor, Endpoint } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import { parseLenient } from "../../src/format/posix-lenient.ts";
import { parse } from "../../src/format/posix-parse.ts";
import { render } from "../../src/format/posix-render.ts";
import { partsOf } from "../domain/fixtures.ts";

/** Keeps leading separators and joins all runs after a name. */
const joinedSeparators = (text: string): string => {
  let joined = "";
  for (const character of text) {
    if (character !== "/" || !joined.endsWith("/") || joined === "/") {
      joined += character;
    }
  }
  return joined;
};

/** Applies the three respellings in ruling 8 using string operations. */
const canonical = (endpoint: Endpoint<"posix">, text: string) => {
  const joined = text.startsWith("//") ? text : joinedSeparators(text);
  const relative =
    joined.startsWith("./") && joined.length > 2 ? joined.slice(2) : joined;
  return endpoint === "dir" && relative !== "" && !relative.endsWith("/")
    ? relative + "/"
    : relative;
};

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"];
const endpoints: ReadonlyArray<Endpoint<"posix">> = ["dir", "file"];

/** Ruling 11, expressed as sequential refusals over split components. */
const expectedFault = (
  anchor: Anchor,
  endpoint: Endpoint<"posix">,
  text: string,
): InvalidPath<"posix"> | undefined => {
  if (text.startsWith("//")) return { _tag: "InvalidRoot" };
  if (text.startsWith("/") !== (anchor === "abs")) {
    return { _tag: "WrongAnchor", expected: anchor };
  }
  if (text.endsWith("/") !== (endpoint === "dir")) {
    return { _tag: "WrongEndpoint", expected: endpoint };
  }
  if (text === "/" || text === "./") return undefined;
  const components = text.split("/");
  const start = anchor === "abs" ? 1 : 0;
  const end = endpoint === "dir" ? -1 : components.length;
  for (const [position, name] of components.slice(start, end).entries()) {
    const admitted = posix.segment(name);
    if ("failure" in admitted) {
      return { _tag: "InvalidName", position, reason: admitted.failure };
    }
  }
  return undefined;
};

const checkFault = (
  anchor: Anchor,
  endpoint: Endpoint<"posix">,
  text: string,
) => {
  const expected = expectedFault(anchor, endpoint, text);
  const actual = parse(anchor, endpoint, text);
  const label = JSON.stringify([anchor, endpoint, text]);
  if (expected === undefined) {
    assert.ok("success" in actual, label);
  } else {
    assert.deepEqual(actual, { _tag: "Failure", failure: expected }, label);
  }
};

await test("lenient reading follows exactly the three respellings", () => {
  const alphabet = ["a", ".", "/", "\0", "\ud800", "\udc00", "\n"];
  let level = [""];
  const texts = [...level];
  for (let size = 1; size <= 5; size += 1) {
    const extend = (prefix: string) => {
      const add = (character: string) => prefix + character;
      return alphabet.map(add);
    };
    level = level.flatMap(extend);
    texts.push(...level);
  }
  for (const text of texts) {
    for (const anchor of anchors) {
      for (const endpoint of endpoints) {
        checkFault(anchor, endpoint, text);
        const expected = parse(anchor, endpoint, canonical(endpoint, text));
        const actual = parseLenient(anchor, endpoint, text);
        const label = JSON.stringify([anchor, endpoint, text]);
        assert.deepEqual(actual, expected, label);
        if ("success" in actual) {
          const rendered = render(actual.success);
          const strict = parse(anchor, endpoint, rendered);
          assert.ok("success" in strict, label);
          assert.deepEqual(
            partsOf(strict.success),
            partsOf(actual.success),
            label,
          );
        }
      }
    }
  }
});
