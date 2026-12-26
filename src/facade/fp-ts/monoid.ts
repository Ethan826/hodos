import type { Monoid } from "fp-ts/lib/Monoid.js";
import type { Constructors } from "../../domain/constructors.ts";
import { joinDirectoriesOf } from "../checked.ts";
import type { RelativeDirectory } from "../../domain/path-instances.ts";
import type { Target } from "../../domain/target.ts";

/** Joining the relative directories of a target, with `empty` as identity. */
export const monoidDirectoryIn = <T extends Target>({
  empty,
}: Pick<Constructors<T>, "empty">): Monoid<RelativeDirectory<T>> => ({
  concat: joinDirectoriesOf(empty),
  empty,
});
