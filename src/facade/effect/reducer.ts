import { Array, Reducer, flow } from "effect";
import type { Constructors } from "../../domain/constructors.ts";
import { compose, segmentsOf } from "../../domain/path.ts";
import type { RelativeDirectory } from "../../domain/path-instances.ts";
import type { Target } from "../../domain/target.ts";

/**
 * Makes the reducer that joins the relative directories of a target. Its
 * `combineAll` gathers the names once, where joining two at a time would copy
 * every earlier name again at each step.
 */
export const reducerAppendIn = <T extends Target>({
  empty,
  directory,
}: Pick<Constructors<T>, "directory" | "empty">): Reducer.Reducer<
  RelativeDirectory<T>
> =>
  Reducer.make<RelativeDirectory<T>>(
    compose,
    empty,
    flow(Array.fromIterable, Array.flatMap(segmentsOf<T>), directory),
  );
