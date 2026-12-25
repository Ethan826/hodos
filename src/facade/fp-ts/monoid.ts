import type { Monoid } from "fp-ts/lib/Monoid.js";
import type { Constructors } from "../../domain/constructors.ts";
import { compose } from "../../domain/path.ts";
import type { RelativeDirectory } from "../../domain/path-instances.ts";
import type { Target } from "../../domain/target.ts";

/** Joining the relative directories of a target, with `empty` as identity. */
export const monoidDirectoryIn = <T extends Target>({
  empty,
}: Pick<Constructors<T>, "empty">): Monoid<RelativeDirectory<T>> => ({
  concat: compose,
  empty,
});
