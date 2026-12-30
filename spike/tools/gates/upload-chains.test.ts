import assert from "node:assert/strict";
import { test } from "node:test";
import { identity } from "../../src/domain/flow.ts";
import { posix } from "../../src/facade/index.ts";
import type { Conversion } from "../../test/facade/code-pages.fixtures.ts";
import { conversions } from "../../test/facade/code-pages.fixtures.ts";
import { signConversions } from "./code-page-signs.fixtures.ts";

// A program can normalize an accepted name, convert it to a code page and
// decode its escapes. These tests run every such chain on every page. The
// steps take all names as one text with a line for each, which is faster.

type Step = (names: string) => string;

const all = [...conversions, ...signConversions];
const pagesOf = ({ pages }: Conversion) => pages;
const pages = [...new Set(all.flatMap(pagesOf))];
const emptyText = "";

/** What Windows writes for a name on one code page. */
const conversionTo = (page: number): Step => {
  const isOnPage = (conversion: Conversion) => conversion.pages.includes(page);
  const entry = ({
    character,
    result,
  }: Conversion): readonly [string, string] => [character, result];
  const changes = new Map(all.filter(isOnPage).map(entry));
  const change = (character: string) => changes.get(character) ?? character;
  return names => names.replaceAll(/[^\p{ASCII}]/gu, change);
};

/**
 * What an escape must not decode to: a control, a dot, a separator, a colon,
 * a percent sign, or a digit or letter that can complete another escape.
 */
const isUnsafeWhenDecoded = (character: string): boolean =>
  character < " " || /[\u007f./\\:%0-9a-f]/iu.test(character);

const characterOfCode = (code: string): string =>
  String.fromCharCode(Number.parseInt(code, 16));

const asciiEscape = /%(?:u00)?([0-7][0-9a-f])/giu;

/** The ASCII characters that the escapes of a text decode to. */
const decodedBy = (text: string): ReadonlyArray<string> => {
  const decodeMatch = ([escape, code]: RegExpMatchArray) => {
    assert.ok(code !== undefined, escape);
    return characterOfCode(code);
  };
  return Array.from(text.matchAll(asciiEscape), decodeMatch);
};

/** What a program gets that decodes the escapes of ASCII characters once. */
const decode = (text: string): string => {
  const decodeMatch = (_escape: string, code: string) => characterOfCode(code);
  return text.replaceAll(asciiEscape, decodeMatch);
};

/**
 * Whether a careless decoder can read a first byte and the next one as an
 * ASCII character: `%c0%af` and `%e0%80%af` as `/`.
 */
const hasOverlongEscape = (text: string): boolean =>
  /%c[01]|%e0%[89]|%[f][0ef]%8|%f8%8[0-7]|%fc%8[0-3]/iu.test(text);

/** Whether a program would read a text as a home folder or an option. */
const startsWithSign = (path: string): boolean => /^[~-]/u.test(path);

/** Whether Windows can read a text as the short name of another file. */
const isShortName = (path: string): boolean =>
  /^(?=[^.]{1,8}(?:\.|$))[^.]*~[0-9]+(?:\.[^.]{1,3})?$/u.test(path);

/** Whether a path climbs, starts at a root or a drive, or is only dots. */
const leadsAway = (path: string): boolean =>
  /(?:^|[/\\])\.[ .]*\.[ .]*(?:[/\\]|$)|^ *\.[ .]*$|^[a-z]:|^[/\\]/iu.test(
    path,
  );

/**
 * Whether a converted name is unsafe as it is, or once it is decoded. A
 * conversion alone can make a subfolder, as `1/4` from `\u00bc`, which stays
 * below the folder.
 */
const isUnsafe = (converted: string): boolean => {
  const forms = [converted, decode(converted)];
  return (
    forms.some(startsWithSign)
    || forms.some(isShortName)
    || leadsAway(converted)
    || hasOverlongEscape(converted)
    || decodedBy(converted).some(isUnsafeWhenDecoded)
  );
};

const everyName = (
  pieces: ReadonlyArray<string>,
  length: number,
): ReadonlyArray<string> => {
  const extendName = (name: string) => {
    const appendPiece = (piece: string) => name + piece;
    return pieces.map(appendPiece);
  };
  const extend = (names: ReadonlyArray<string>) => names.flatMap(extendName);
  return Array.from({ length }).reduce<ReadonlyArray<string>>(extend, [
    emptyText,
  ]);
};

const characterOf = ({ character }: Conversion) => character;
const signs = [...new Set(signConversions.map(characterOf))];

/** Every recorded character in each place where a sign or a digit matters. */
const framed: ReadonlyArray<string> = signs.flatMap(sign => [
  `${sign}rf`,
  `${sign}7eroot`,
  `${sign}2drf`,
  `%${sign}eroot`,
  `%7${sign}root`,
  `%2${sign}rf`,
  `GIT${sign}7e1`,
  `GIT%7${sign}1`,
  `GIT%7e${sign}`,
  `GIT${sign}1`,
  `GIT~${sign}`,
  `a${sign}2fb`,
  `a${sign}5cb`,
  `a%${sign}fb`,
  `a%${sign}cb`,
  `a%0${sign}b`,
  `a%1${sign}b`,
  `a%2${sign}b`,
  `a%3${sign}b`,
  `a%4${sign}b`,
  `a%6${sign}b`,
  `a%e${sign}%80b`,
  `a%f${sign}%80b`,
  `a%5${sign}b`,
  `a%${sign}0%afb`,
  `a%c${sign}%afb`,
  `a%c0%${sign}fb`,
  `a%c0%a${sign}b`,
  `a%${sign}002fb`,
  `a%u${sign}02fb`,
  `a%u00${sign}fb`,
  `a%u002${sign}b`,
]);

/** Characters of each kind, for names with several of them. */
const pieces = Array.from(
  "a%2f~1."
    + "\u2030\u066a\uff05\u0662\u0192\u00e8"
    + "\u00f0\u00bc\u2081\uff5e\u2248\u2500\u2122\u3399",
);

/** Endings that exercise composition, decomposition and converted dots. */
const focusedPieces = [
  "\u207brf",
  "\u2022TXT",
  "\u2026TXT",
  "e\u03000%afb",
  "\uff45\u03000%afb",
  "\u03acb",
];

const continueWith = (
  starts: ReadonlyArray<string>,
  ends: ReadonlyArray<string>,
) => {
  const continuations = (start: string) => {
    const complete = (end: string) => start + end;
    return ends.map(complete);
  };
  return starts.flatMap(continuations);
};

/**
 * NFD and NFKD write `ñ` as `n` and U+0303, which can become `~`.
 * These steps keep single characters with a tilde, as in `Niñ1.txt`.
 */
const decomposeWith =
  (form: "NFD" | "NFKD"): Step =>
  names => {
    const decomposeCharacter = (character: string) => {
      const decomposed = character.normalize(form);
      const isLetterWithTilde =
        character !== "\u0303" && decomposed.includes("\u0303");
      return isLetterWithTilde ? character : decomposed;
    };
    return names.replaceAll(/[^\p{ASCII}]/gu, decomposeCharacter);
  };

const canonicalComposition: Step = names => names.normalize("NFC");
const compatibilityComposition: Step = names => names.normalize("NFKC");

const normalizers: ReadonlyArray<Step> = [
  identity,
  canonicalComposition,
  compatibilityComposition,
  decomposeWith("NFD"),
  decomposeWith("NFKD"),
];

const isAccepted = (name: string) => posix.safeUploadSegment(name).success;

/**
 * Pages that write every character of a text alike. One page of each group
 * gives the answer of all of them.
 */
const distinctPages = (text: string): ReadonlyArray<number> => {
  const characters = [...new Set(Array.from(text))].join(emptyText);
  const group = (page: number): readonly [string, number] => {
    const convert = conversionTo(page);
    return [convert(characters), page];
  };
  return [...new Map(pages.map(group)).values()];
};

/** The names that some chain makes unsafe, each with what it becomes. */
const unsafeNames = (names: ReadonlyArray<string>): ReadonlyArray<string> => {
  const lines = names.join("\n");
  const normalize = (step: Step) => step(lines);
  const normalized = [...new Set(normalizers.map(normalize))];
  // The verdict on each text that is already checked, since many repeat.
  const verdicts = new Map<string, boolean>();
  const isUnsafeOnce = (converted: string): boolean => {
    const known = verdicts.get(converted);
    if (known !== undefined) return known;
    const verdict = isUnsafe(converted);
    verdicts.set(converted, verdict);
    return verdict;
  };
  const convertedBy = (page: number) => {
    const convert = conversionTo(page);
    const convertedLines = (text: string) => convert(text).split("\n");
    return normalized.map(convertedLines);
  };
  const unsafeAfterConversion = (converted: ReadonlyArray<string>) => {
    assert.equal(converted.length, names.length);
    const convertedIsUnsafe = (name: string, index: number) => {
      const convertedName = converted[index];
      assert.ok(convertedName !== undefined, name);
      return isUnsafeOnce(convertedName);
    };
    return names.filter(convertedIsUnsafe);
  };
  const found = distinctPages(normalized.join("\n"))
    .flatMap(convertedBy)
    .flatMap(unsafeAfterConversion);
  return [...new Set(found)];
};

await test("no chain of steps makes an accepted name unsafe", () => {
  const starts = [
    emptyText,
    "a%",
    "GIT",
    "a%c0",
    "\u2122\u2122\u2122",
    "%7",
    "GIT%7e",
  ];
  const combined = everyName(pieces, 3);
  const continued = continueWith(starts, combined);
  // Exercise these spellings without growing the three-piece product.
  const focused = continueWith(
    [emptyText, "GIT\uff5e1", "a%", "a%0"],
    focusedPieces,
  );
  const names = [...framed, ...continued, ...focused];
  const accepted = names.filter(isAccepted);
  assert.ok(signs.length > 300 && accepted.length > 10_000);
  assert.deepEqual(unsafeNames(accepted).slice(0, 20), []);
});

await test("the chains find what the rule refuses", () => {
  const unsafe = [
    "a%2\u0192b",
    "GIT\uff5e1",
    "\u2500rf",
    "%7eroot",
    "\u207brf",
    "GIT\uff5e1\u2022TXT",
    "GIT\uff5e1\u2026TXT",
    "a%e\u03000%afb",
    "a%\uff45\u03000%afb",
    "a%0\u03acb",
  ];
  const found = unsafeNames([...unsafe, "plain.txt"]);
  assert.deepEqual([...found].sort(), [...unsafe].sort());
});
