import { Array, Reducer, flow } from "effect";
import type { Constructors } from "../../domain/constructors.ts";
import { segmentsOf } from "../../domain/path.ts";
import {
  joinDirectoriesOf,
  requireDirectoryLike,
  requireItems,
} from "../checked.ts";
import type { RelativeDirectory } from "../../domain/path-instances.ts";
import type { Target } from "../../domain/target.ts";

/**
 * Makes the reducer that joins the relative directories of a target. Its
 * `combineAll` gathers the names once, where joining two at a time would copy
 * every earlier name again at each step. It throws `NotAList` for a value that
 * is no iterable, for a text and for an array with a hole.
 */
export const reducerAppendIn = <T extends Target>({
  empty,
  directory,
}: Pick<Constructors<T>, "directory" | "empty">): Reducer.Reducer<
  RelativeDirectory<T>
> => {
  const requireDirectory = requireDirectoryLike(empty);
  const namesOf = (path: RelativeDirectory<T>) =>
    segmentsOf(requireDirectory(path));
  return Reducer.make<RelativeDirectory<T>>(
    joinDirectoriesOf(empty),
    empty,
    flow(requireItems, Array.flatMap(namesOf), directory),
  );
};
