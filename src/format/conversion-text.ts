import type { Codec } from "../domain/conversion.ts";
import { pipe } from "../domain/flow.ts";
import type { Result } from "../domain/result.ts";
import { fail, filterOrFail, flatMap, succeed } from "../domain/result.ts";
import { hasLoneSurrogate } from "../domain/segment-rules.ts";

/** What was expected of a text that a URL cannot hold. */
const wholeCharacters = "a text without half of a surrogate pair";

/** What was expected of a value that its own text does not give back. */
const readableValue = "a value that reads back as it was written";

/**
 * Writes one value, reads the text and writes it again. A value is refused
 * if its own conversion does not take its text back, because it would be
 * lost without a word.
 */
export const writeValue =
  ({ read, write }: Codec) =>
  (value: unknown): Result<string, string> => {
    const notReadable = () => readableValue;
    const readBack = (text: string) => {
      const isSame = (again: string) => again === text;
      return pipe(
        read(text),
        flatMap(write),
        filterOrFail(isSame, notReadable),
      );
    };
    return pipe(write(value), flatMap(refuseHalves), flatMap(readBack));
  };

const refuseHalves = (text: string): Result<string, string> =>
  hasLoneSurrogate(text) ? fail(wholeCharacters) : succeed(text);
