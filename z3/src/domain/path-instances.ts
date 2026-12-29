import type { Path } from "./path.ts";
import { compose } from "./path.ts";
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts";
import type { Action, Category, Monoid } from "./type-classes.ts";
import type { TypeLambda } from "./type-lambda.ts";

/** The relative directories of a target. */
export type RelativeDirectory<T extends Target> = Path<
  T,
  "rel",
  DirectoryEndpoint<T>
>;

/** The absolute directories of a target. */
export type AbsoluteDirectory<T extends Target> = Path<
  T,
  "abs",
  DirectoryEndpoint<T>
>;

/** The paths of a target as arrows from an anchor to an endpoint. */
export interface PathLambda<T extends Target> extends TypeLambda {
  readonly type: Path<T, this["Fixed"] & Anchor, this["Value"] & Endpoint<T>>;
}

/** Relative directories join by `compose`, and `empty` changes nothing. */
export const directoryMonoid = <T extends Target>(
  empty: RelativeDirectory<T>,
): Monoid<RelativeDirectory<T>> => ({ combine: compose, initialValue: empty });

/** Relative directories move an absolute directory to one below it. */
export const directoryAction = <T extends Target>(
  empty: RelativeDirectory<T>,
): Action<AbsoluteDirectory<T>, RelativeDirectory<T>> => ({
  monoid: directoryMonoid(empty),
  act: compose,
});

/**
 * All the paths of a target. They compose at a directory, which is where a
 * relative path starts and where a directory path ends.
 */
export const pathCategory = <T extends Target>(
  empty: RelativeDirectory<T>,
): Category<PathLambda<T>, "rel", DirectoryEndpoint<T>> => ({
  identity: empty,
  compose,
});
