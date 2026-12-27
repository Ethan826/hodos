import type { Extension } from "../domain/extension.ts";
import { flow, pipe } from "../domain/flow.ts";
import { gatherItems } from "../domain/iterable.ts";
import { checkAnyName, checkName } from "../domain/name-kind.ts";
import type { RelativeDirectory } from "../domain/path-instances.ts";
import type { PathKind } from "../domain/path-kind.ts";
import { checkAnyPath, checkPath } from "../domain/path-kind.ts";
import type { Segment } from "../domain/segment.ts";
import { checkNames } from "../domain/segments.ts";
import type { Target } from "../domain/target.ts";
import {
  checkDirectoryLike,
  extendChecked,
  joinDirectoriesLike,
} from "../features/checked-paths.ts";
import {
  extensionKindFailure,
  listFailure,
  nameFailure,
  namesFailure,
  pathFailure,
} from "../format/kind-failure.ts";
import { valueOrThrow } from "./throwing.ts";

// Domain and Features check the values. The functions below throw a plain
// Error whose cause is the failure, or give the value.

/** Gives the value, or throws because a path was of the wrong kind. */
export const pathOrThrow = /* @__PURE__ */ valueOrThrow(pathFailure);
const nameOrThrow = /* @__PURE__ */ valueOrThrow(nameFailure);
const namesOrThrow = /* @__PURE__ */ valueOrThrow(namesFailure);
const listOrThrow = /* @__PURE__ */ valueOrThrow(listFailure);
const extensionOrThrow = /* @__PURE__ */ valueOrThrow(extensionKindFailure);

/** Requires a path of one kind, such as the relative paths of a target. */
export const requirePath = (kind: PathKind) =>
  flow(checkPath(kind), pathOrThrow);

/** Requires a path of any target. */
export const requireAnyPath = /* @__PURE__ */ flow(checkAnyPath, pathOrThrow);

/** Requires a name of the target. */
export const requireName = (target: Target) =>
  flow(checkName(target), nameOrThrow);

/** Requires a name of any target. */
export const requireAnyName = /* @__PURE__ */ flow(checkAnyName, nameOrThrow);

/** Requires a list without holes, of names of the target. */
export const requireNames = <T extends Target>(target: T) =>
  flow(checkNames(target), namesOrThrow);

/**
 * Reads the items of a dense array or another iterable, such as a `Set`, in
 * order. A string (including `new String("a")`), a sparse array, or any other
 * non-iterable throws an `Error` with the cause code `NotAList`.
 */
export const requireItems = <Item>(
  input: Iterable<Item>,
): ReadonlyArray<Item> => pipe(input, gatherItems, listOrThrow);

/** Makes the `withExtension` of a target, which waits for the name. */
export const checkedExtension = <T extends Target>(target: T) => {
  const extend = extendChecked(target);
  return (extension: Extension) =>
    (name: Segment<T>): Segment<T> => {
      const extendName = extensionOrThrow(extend(extension));
      return pipe(name, extendName, nameOrThrow);
    };
};

/** Requires a relative directory of the same target as another one. */
export const requireDirectoryLike = <T extends Target>(
  empty: RelativeDirectory<T>,
) => flow(checkDirectoryLike(empty), pathOrThrow);

/**
 * Joins the relative directories of the target of `empty`. The monoid of the
 * fp-ts adapter and the reducer of the Effect adapter share it.
 */
export const joinDirectoriesOf = <T extends Target>(
  empty: RelativeDirectory<T>,
) => {
  const join = joinDirectoriesLike(empty);
  return (
    left: RelativeDirectory<T>,
    right: RelativeDirectory<T>,
  ): RelativeDirectory<T> => pathOrThrow(join(left, right));
};
