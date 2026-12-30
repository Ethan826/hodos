import type { Codec } from "../domain/conversion.ts";
import { pipe } from "../domain/flow.ts";
import type { Result } from "../domain/result.ts";
import { filterOrFail, flatMap } from "../domain/result.ts";
import { hasLoneSurrogate } from "../domain/segment-rules.ts";

/** What was expected of a text that a URL cannot hold. */
const wholeCharacters = "a text without half of a surrogate pair";

/** What was expected of a value that its own text does not give back. */
export const readableValue = "a value that reads back as it was written";

/**
 * Writes one value, reads that text, then writes the result again. For
 * example, if the first write gives `"01"` and the second gives `"1"`,
 * the first spelling cannot be emitted as this conversion's canonical text.
 * A lone surrogate, such as `"\uD800"`, also fails before URL escaping.
 */
export const writeValue =
  ({ read, write }: Codec) =>
  (value: unknown): Result<string, string> => {
    const notReadable = () => readableValue;
    const notWhole = () => wholeCharacters;
    const readBack = (text: string) => {
      const isSame = (again: string) => again === text;
      return pipe(
        read(text),
        flatMap(write),
        filterOrFail(isSame, notReadable),
      );
    };
    return pipe(
      write(value),
      filterOrFail(isWhole, notWhole),
      flatMap(readBack),
    );
  };

/** Whether a text has no half of a surrogate pair, so a URL can hold it. */
const isWhole = (text: string): boolean => !hasLoneSurrogate(text);
