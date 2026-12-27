import type {
  Anchor,
  Endpoint,
  NativeTarget,
  Target,
} from "../domain/target.ts";

/**
 * The field of a failure that says which word the caller asked for. A program
 * without types can pass any value as the word, such as a part of a request,
 * and a failure must not repeat it. The functions below return one of the
 * right words. For any other value no case matches, so they return `undefined`,
 * and `{ ...undefined }` adds no field. The types leave that out, because the
 * compiler refuses such a call.
 */
export interface Expected<Word> {
  readonly expected: Word;
}

/** Names the anchor that the caller asked for. */
export const expectedAnchor = (word: Anchor): Expected<Anchor> => {
  switch (word) {
    case "abs":
    case "rel":
      return { expected: word };
  }
};

/** Names the end of a POSIX, Windows or native path. */
export const expectedNativeEnd = (
  word: Endpoint<NativeTarget>,
): Expected<Endpoint<NativeTarget>> => {
  switch (word) {
    case "dir":
    case "file":
      return { expected: word };
  }
};

/** Names the end of a URL path. */
export const expectedUrlEnd = (
  word: Endpoint<"url">,
): Expected<Endpoint<"url">> => {
  switch (word) {
    case "trailingSlash":
    case "noTrailingSlash":
      return { expected: word };
  }
};

/** Every anchor and endpoint, which the compiler keeps complete. */
const pathWords: Readonly<Record<Anchor | Endpoint<Target>, true>> = {
  abs: true,
  rel: true,
  dir: true,
  file: true,
  trailingSlash: true,
  noTrailingSlash: true,
};

/** Whether a word is one that a message can repeat. */
export const isPathWord = (word: string): boolean =>
  Object.keys(pathWords).includes(word);
