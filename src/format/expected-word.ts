import type {
  Anchor,
  Endpoint,
  NativeTarget,
  Target,
} from "../domain/target.ts";
import { isText } from "../domain/text.ts";

/**
 * The field of a failure that says which word the caller asked for. A program
 * without types can pass any value as the word, such as a part of a request,
 * and a failure must not repeat it. The functions below return one of the
 * right words. For any other value they return `undefined`, and spreading
 * that result adds no field. Calls with a typed anchor or endpoint have a
 * required `expected` field, so callers can read it without a presence check.
 */
export interface Expected<Word> {
  readonly expected: Word;
}

/**
 * Looks up a word by exact spelling. Requiring a primitive string before
 * checking own keys keeps objects and inherited property names out.
 */
const expectedIn = <Word extends string>(
  words: Readonly<Record<Word, true>>,
) => {
  const isKnown = (word: unknown): word is Word =>
    isText(word) && Object.hasOwn(words, word);

  function expected(word: Word): Expected<Word>;
  function expected(word: unknown): Expected<Word> | undefined;
  function expected(word: unknown): Expected<Word> | undefined {
    return isKnown(word) ? { expected: word } : undefined;
  }
  return expected;
};

/** Names the anchor that the caller asked for. */
export const expectedAnchor = /* @__PURE__ */ expectedIn<Anchor>({
  abs: true,
  rel: true,
});

/** Names the end of a POSIX, Windows or native path. */
export const expectedNativeEnd = /* @__PURE__ */ expectedIn<
  Endpoint<NativeTarget>
>({
  dir: true,
  file: true,
});

/** Names the end of a URL path. */
export const expectedUrlEnd = /* @__PURE__ */ expectedIn<Endpoint<"url">>({
  trailingSlash: true,
  noTrailingSlash: true,
});

/**
 * Describes the path that a schema expects. The message includes a valid
 * anchor and an endpoint of this target when the caller supplies them.
 */
export const schemaPathDescription = (
  target: Target,
  anchor: unknown,
  endpoint: unknown,
): string => {
  const start = expectedAnchor(anchor)?.expected;
  const expectedEnd = target === "url" ? expectedUrlEnd : expectedNativeEnd;
  const end = expectedEnd(endpoint)?.expected;
  return [target, start, end, "path"].filter(isText).join(" ");
};
