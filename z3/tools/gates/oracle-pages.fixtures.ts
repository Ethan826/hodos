import path from "node:path";
import type { Conversion } from "../../test/facade/code-pages.fixtures.ts";
import { conversions } from "../../test/facade/code-pages.fixtures.ts";

/** Whether the rule under test takes a name. */
type Accepts = (name: string) => boolean;

/** The folder of the uploads, on a drive that no name in the test has. */
const folder = "Z:\\uploads";

/**
 * Windows drops dots and spaces at the end of a name, so `.. ` is `..`. A
 * piece with only dots and spaces is the folder itself or its parent.
 */
const readPiece = (piece: string): string => {
  if (!/^[. ]+$/u.test(piece)) return piece;
  return piece.replaceAll(" ", "").length > 1 ? ".." : ".";
};

/** Whether Node's Windows rules put the path outside the folder or on it. */
export const leavesFolder = (name: string): boolean => {
  const pieces = name.split(/[/\\]/u).map(readPiece);
  const resolved = path.win32.resolve(folder, pieces.join("\\"));
  return !resolved.startsWith(folder + "\\");
};

/** One name converter for each recorded Windows code page. */
const convertersByPage = (): ReadonlyArray<(name: string) => string> => {
  const pagesOf = ({ pages }: Conversion) => pages;
  const converterFor = (page: number) => {
    const isOnPage = ({ pages }: Conversion) => pages.includes(page);
    const changeOf = ({
      character,
      result,
    }: Conversion): readonly [string, string] => [character, result];
    const changes = new Map(conversions.filter(isOnPage).map(changeOf));
    const convert = (character: string) => changes.get(character) ?? character;
    return (name: string) => Array.from(name, convert).join("");
  };
  return [...new Set(conversions.flatMap(pagesOf))].map(converterFor);
};

const forms = ["NFC", "NFD", "NFKC", "NFKD"];

/** Whether some page makes a path out of the folder of a name. */
const isUnsafe = (name: string): boolean => {
  const normalize = (form: string) => name.normalize(form);
  const spellings = [...new Set([name, ...forms.map(normalize)])];
  const leavesOnPage = (convert: (name: string) => string) =>
    spellings.map(convert).some(leavesFolder);
  return converters.some(leavesOnPage);
};
const converters = convertersByPage();

/** The accepted names that a code page leads out of the folder. */
export const unsafeNames = (
  names: ReadonlyArray<string>,
  accepts: Accepts,
): ReadonlyArray<string> => names.filter(accepts).filter(isUnsafe);

/** Names with a character of Windows' list in each place that matters. */
export const convertedNames = (): ReadonlyArray<string> => {
  const namesWith = ({ character }: Conversion) => [
    character,
    character + character,
    `${character}a`,
    `a${character}`,
    `a${character}b`,
    `C${character}a`,
    `a${character}..${character}b`,
    `..${character}b`,
    `a${character}..`,
    `${character}.${character}`,
    `${character}. ${character}b`,
  ];
  return [...new Set(conversions.flatMap(namesWith))];
};

/** The characters that become a separator or a colon inside a taken name. */
export const passingInside = (accepts: Accepts): ReadonlyArray<string> => {
  const isSyntax = ({ result }: Conversion) => result !== ".";
  const characterOf = ({ character }: Conversion) => character;
  const passes = (character: string) => accepts("ab" + character + "c");
  const characters = conversions.filter(isSyntax).map(characterOf);
  return [...new Set(characters)].filter(passes).sort();
};
