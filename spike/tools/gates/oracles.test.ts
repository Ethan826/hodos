import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, win32 } from "../../src/facade/index.ts";
import { signConversions } from "./code-page-signs.fixtures.ts";
import {
  byteSequences,
  decodingsOf,
  escapeOf,
} from "./oracle-decoders.fixtures.ts";
import {
  charactersFrom,
  charactersIn,
  readRecorded,
  ReservedNames,
  reservedNames,
  unicodeSets,
  UnicodeSets,
} from "./oracle-lists.fixtures.ts";
import { compareNames } from "./oracle-names.fixtures.ts";
import {
  convertedNames,
  passingInside,
  unsafeNames,
} from "./oracle-pages.fixtures.ts";
import type { Names } from "./oracle-urls.fixtures.ts";
import {
  disputedPathnames,
  pathnameOf,
  readWithHodos,
} from "./oracle-urls.fixtures.ts";

// A test that is made from the same list as the code repeats its mistakes.
// Here the answers come from other programs: CPython, Perl, the `URL` and
// `TextDecoder` of the runtime, and Windows itself.

const list = readRecorded(reservedNames, ReservedNames);
const refuses = (name: string) => !win32.safeSegment(name).success;

/**
 * CPython uppercases the dotless i (U+0131) to `I`, making this name
 * `CONIN$`. Hodos follows the Windows Server 2025 and Windows 11 trial in
 * `docs/windows-names.md`, where `con\u0131n$` worked as an ordinary name.
 */
const disputed = ["CON\u0131N$"];

await test("win32.segment refuses the names that CPython reserves", () => {
  const comparison = compareNames(list, refuses);
  assert.deepEqual(comparison.disputed, disputed);
  assert.ok(comparison.compared > 1_300_000, String(comparison.compared));
});

await test("the comparison with CPython finds a wrong rule", () => {
  const range = list.frames["COM{}"];
  assert.ok(range !== undefined);
  const small = { ...list, frames: { "COM{}": range } };
  const refusesZero = (name: string) => refuses(name) || name === "COM0";
  assert.deepEqual(compareNames(small, refusesZero).disputed, ["COM0"]);
  const acceptsPrinter = (name: string) => refuses(name) && name !== "Prn.txt";
  assert.deepEqual(compareNames(small, acceptsPrinter).disputed, ["Prn.txt"]);
});

await test("a changed list is refused", () => {
  const other = { ...reservedNames, digest: unicodeSets.digest };
  assert.throws(
    () => readRecorded(other, ReservedNames),
    /reserved-names\.json is not the recorded list/u,
  );
  const otherSets = { ...unicodeSets, digest: reservedNames.digest };
  assert.throws(
    () => readRecorded(otherSets, UnicodeSets),
    /unicode-sets\.json is not the recorded list/u,
  );
});

await test("a malformed range in an oracle list is refused", () => {
  for (const range of ["", "20z", "20-", "20-21-22", "21-20", "110000"]) {
    const read = () => charactersIn(range);
    assert.throws(read, /Invalid code point range/u, JSON.stringify(range));
  }
});

const lastUnit = 0xffff;
const everyUnit = charactersFrom(0, lastUnit);

await test("url.parseLenient reads what URL writes for a character", () => {
  const textsWith = (character: string) => [
    "/" + character,
    `/a${character}b`,
    `/a/${character}/b`,
  ];
  const texts = everyUnit.flatMap(textsWith);
  const pathnames = [...new Set(texts.map(pathnameOf))];
  assert.ok(pathnames.length > 190_000, String(pathnames.length));
  assert.deepEqual(disputedPathnames(pathnames, readWithHodos), []);
  const isRead = (pathname: string) => readWithHodos(pathname) !== undefined;
  assert.ok(pathnames.filter(isRead).length > 190_000);
});

const spell = (bytes: ReadonlyArray<number>) => bytes.map(escapeOf).join("");
const escapes = byteSequences.map(spell);

await test("url.parseLenient decodes as the runtime decodes UTF-8", () => {
  assert.equal(escapes.length, 216_832);
  const inPathname = (escaped: string) => "/a" + escaped;
  const pathnames = escapes.map(inPathname);
  assert.deepEqual(disputedPathnames(pathnames, readWithHodos), []);
});

await test("the comparison with URL finds a wrong reader", () => {
  const refusesBar = (pathname: string): Names =>
    pathname.includes("|") ? undefined : readWithHodos(pathname);
  assert.deepEqual(disputedPathnames(["/a|b", "/a"], refusesBar), ["/a|b"]);
  const keepsEscapes = (pathname: string): Names => [pathname.slice(1)];
  const pathnames = ["/a", "/%41", "/%C0%AF", "/a%2Fb", "/%2e%2e", "/%", "/"];
  assert.deepEqual(
    disputedPathnames(pathnames, keepsEscapes),
    pathnames.slice(1),
  );
});

const acceptsUpload = (name: string) => posix.safeUploadSegment(name).success;

/** A separator, a colon or a control anywhere, or a name of only dots. */
const pathSyntax = /[/\\:]|(?=\p{ASCII})\p{Cc}|^\.+$/u;
const decodesToSyntax = (name: string) => {
  const isSyntax = (text: string) => pathSyntax.test(text);
  // Some programs take the Arabic percent sign U+066A for `%`.
  const plain = name.replaceAll("\u066a", "%");
  return decodingsOf(plain).some(isSyntax);
};

await test("no upload name decodes to path syntax", () => {
  const namesWith = (escaped: string) => [
    escaped,
    `a${escaped}b`,
    escaped.replaceAll("%", "%25"),
    escaped.replaceAll("%", "\u066a"),
  ];
  const accepted = escapes.flatMap(namesWith).filter(acceptsUpload);
  assert.ok(accepted.length > 160_000, String(accepted.length));
  assert.deepEqual(accepted.filter(decodesToSyntax), []);
});

await test("the decoders find each kind of escaped slash", () => {
  const slashes = ["%2f", "%2F", "%252f", "%25252F", "%c0%af", "%e0%80%af"];
  const longer = ["%f0%80%80%af", "%f8%80%80%80%af", "%fc%80%80%80%80%af"];
  const others = ["%5c", "\u066a2f", "%3A", "%00", "%2e%2E", "%c0%ae"];
  const unsafe = [...slashes, ...longer, ...others];
  assert.deepEqual(unsafe.filter(decodesToSyntax), unsafe);
  const harmless = ["%20", "%C3%A9", "%c2%af", "%e2%81%84", "50%", "a%2eb"];
  assert.deepEqual(harmless.filter(decodesToSyntax), []);
});

await test("no code page of Windows leads an upload out of its folder", () => {
  const names = convertedNames();
  assert.ok(names.length > 200, String(names.length));
  assert.deepEqual(unsafeNames(names, acceptsUpload), []);
  const acceptsAll = () => true;
  assert.equal(unsafeNames(names, acceptsAll).length, 130);
});

/**
 * Inside a name these become `/`, `\` or `:` on some page and still pass. The
 * first two make a folder below the uploads. The others start the name of a
 * stream, a second set of contents of the same file.
 */
const passing = [
  "\u0160",
  "\u0301",
  "\u0589",
  "\u2026",
  "\u2236",
  "\ufe55",
  "\uff1a",
];

await test("only the known characters pass inside an upload name", () => {
  const inOrder = [...passing].sort();
  assert.deepEqual(passingInside(acceptsUpload), inOrder);
  const alsoYen = (name: string) => acceptsUpload(name) || name === "ab\u00a5c";
  assert.deepEqual(passingInside(alsoYen), ["\u00a5", ...inOrder].sort());
});

await test("a code page of Windows writes ~ for \uff5e", () => {
  const isWave = ({ character, result }: (typeof signConversions)[number]) =>
    character === "\uff5e" && result === "~";
  assert.ok(signConversions.some(isWave));
});
