import type { AnyPath } from "../domain/path.ts";
import { endpointOf, segmentsOf } from "../domain/path.ts";
import { rootWordsOf } from "./root-words.ts";
import type { Segment } from "../domain/segment.ts";
import type {
  DirectoryEndpoint,
  FileEndpoint,
  Target,
} from "../domain/target.ts";

/** The spellings shared by a target's reader and writer. */
export interface Spelling<T extends Target> {
  readonly separator: string;
  readonly emptyDirectory: string;
  readonly directory: DirectoryEndpoint<T>;
  readonly file: FileEndpoint<T>;
}

/**
 * Text that adds no characters when joined with other text.
 */
export const emptyText = "";

/** Whether a text has no characters. */
export const isEmptyText = (text: string): boolean => text === emptyText;

/**
 * A list that adds no names when joined with another list.
 */
export const emptyNames: ReadonlyArray<string> = [];

/** The word after the separator that ends a directory. */
const afterDirectory = [emptyText];

/** Makes a canonical renderer with the target's spelling and name writer. */
export const renderWith =
  <T extends Target>(
    { separator, emptyDirectory, directory }: Spelling<T>,
    writeName: (name: Segment<T>) => string,
  ) =>
  (path: AnyPath<T>): string => {
    const names = segmentsOf(path).map(writeName);
    const end = endpointOf(path) === directory ? afterDirectory : emptyNames;
    const text = [...rootWordsOf(path), ...names, ...end].join(separator);
    return text === emptyText ? emptyDirectory : text;
  };
