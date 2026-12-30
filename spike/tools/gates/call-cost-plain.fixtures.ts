import assert from "node:assert/strict";

/** A name as the plain versions hold it. */
interface PlainName {
  readonly text: string;
}

/** A path as the plain versions hold it. */
export interface PlainPath {
  readonly root: string;
  readonly names: ReadonlyArray<PlainName>;
}

const posixRefused = /[/\0]|\p{Surrogate}/u;
const windowsRefused = /[<>:"/\\|?*]|(?=\p{ASCII})\p{Cc}|\p{Surrogate}/u;
const urlRaw = /[^A-Za-z0-9_.!~*'()-]/u;
const urlEscape = /%[0-7][0-9A-F]|%[CD][0-9A-F]%[89AB][0-9A-F]/gu;
const uploadRefused = [
  windowsRefused,
  /[\u007f-\u009f\u2028\u2029]/u,
  /\p{Bidi_Control}/u,
  /\p{Default_Ignorable_Code_Point}/u,
  /\p{Co}|\p{Noncharacter_Code_Point}/u,
  /^[.~ \p{Dash_Punctuation}]/u,
];

/** Checks a name with one pattern and freezes it. */
const nameWith =
  (refused: RegExp) =>
  (text: string): PlainName => {
    assert.ok(text !== "" && text !== "." && text !== "..");
    assert.ok(!refused.test(text));
    return Object.freeze({ text });
  };

/** Does the work of `segment` in one step. */
export const plainName = nameWith(posixRefused);
const plainWindowsName = nameWith(windowsRefused);

/** Does the work of `directoryFrom`. */
export const plainPath = (
  root: string,
  texts: ReadonlyArray<string>,
): PlainPath =>
  Object.freeze({ root, names: Object.freeze(texts.map(plainName)) });

/** Does the work of `append`. */
export const plainAppend = (base: PlainPath, child: PlainPath): PlainPath =>
  Object.freeze({
    root: base.root,
    names: Object.freeze(base.names.concat(child.names)),
  });

/** Does the work of `render` for POSIX and Windows. */
export const plainRender = (
  { root, names }: PlainPath,
  separator: string,
): string => {
  const textOf = ({ text }: PlainName) => text;
  return [root, ...names.map(textOf)].join(separator);
};

/** Does the work of `render` for URLs. */
export const plainUrlRender = ({ root, names }: PlainPath): string => {
  const encode = ({ text }: PlainName) => encodeURIComponent(text);
  return [root, ...names.map(encode)].join("/");
};

/** Splits a text and reads each name after the root. */
const parseWith =
  (separator: string, readName: (text: string) => PlainName) =>
  (text: string): PlainPath => {
    const [root, ...names] = text.split(separator);
    assert.ok(root !== undefined);
    return Object.freeze({ root, names: Object.freeze(names.map(readName)) });
  };

/** Does the work of `url.parse` for one name. */
const readUrlName = (text: string): PlainName => {
  assert.ok(!urlRaw.test(text.replace(urlEscape, "")));
  const decoded = decodeURIComponent(text);
  assert.equal(encodeURIComponent(decoded) === text, true);
  return plainName(decoded);
};

/** Does the work of `posix.parse`. */
export const plainPosixParse = parseWith("/", plainName);
/** Does the work of `win32.parse`. */
export const plainWindowsParse = parseWith("\\", plainWindowsName);
/** Does the work of `url.parse`. */
export const plainUrlParse = parseWith("/", readUrlName);

/** Does the work of `safeUploadSegment` with fewer rules. */
export const plainUpload = (text: string): PlainName => {
  const normalized = text.normalize("NFKC");
  const refuses = (pattern: RegExp) =>
    pattern.test(text) || pattern.test(normalized);
  assert.ok(!uploadRefused.some(refuses));
  return Object.freeze({ text });
};
