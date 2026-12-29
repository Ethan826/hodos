import assert from "node:assert/strict";
import { test } from "node:test";
import { segmentsOf, textOf, url } from "../../src/facade/index.ts";

/**
 * A server gets the pathname of a request as a WHATWG URL parser wrote it.
 * That standard leaves `[`, `]` and `|` literal in a path:
 * https://url.spec.whatwg.org/#path-percent-encode-set
 * The path encode set now includes `^`. Measurements of `URL` show that
 * Node 22.15.0 through 22.21.1 leave `^` literal in a pathname and
 * Node 24.11.1 through 26.7.0 write `%5E`.
 */

/** The decoded names of an absolute pathname, or the failure. */
const namesOf = (pathname: string) => {
  const read = url.safeParseLenient("abs", "noTrailingSlash", pathname);
  return read.success ? segmentsOf(read.data).map(textOf) : read.error;
};

await test("lenient reader reads [ and ] as a browser sends them", () => {
  assert.deepEqual(namesOf("/pages/[id].js"), ["pages", "[id].js"]);
});

await test("lenient reader reads a literal | as a browser sends it", () => {
  assert.deepEqual(namesOf("/a|b"), ["a|b"]);
});

await test("lenient reader reads a literal ^", () => {
  assert.deepEqual(namesOf("/a^b"), ["a^b"]);
});

await test("lenient reader reads the ASCII characters that URL writes", () => {
  const delimiters = new Set(["/", "\\", "?", "#", "%"]);
  const printable = Array.from({ length: 95 }, (_, offset) =>
    String.fromCharCode(0x20 + offset),
  ).filter(character => !delimiters.has(character));
  const refused = printable.filter(character => {
    const name = `a${character}b`;
    const pathname = new URL(`http://host.test/${name}`).pathname;
    const names = namesOf(pathname);
    return !(Array.isArray(names) && names[0] === name);
  });
  assert.deepEqual(refused, []);
});
