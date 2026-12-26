import { checkExtension } from "../domain/extension.ts";
import type { Extension } from "../domain/extension.ts";
import { flow } from "../domain/flow.ts";
import { checkAnyName, checkName } from "../domain/name-kind.ts";
import { compose, targetOf } from "../domain/path.ts";
import type { RelativeDirectory } from "../domain/path-instances.ts";
import type { PathKind } from "../domain/path-kind.ts";
import {
  checkAnyPath,
  checkPath,
  relativeDirectoryOf,
} from "../domain/path-kind.ts";
import { withExtension } from "../domain/segment.ts";
import type { Segment } from "../domain/segment.ts";
import { checkNames } from "../domain/segments.ts";
import type { Target } from "../domain/target.ts";
import {
  extensionKindFailure,
  nameFailure,
  namesFailure,
  pathFailure,
} from "../format/kind-failure.ts";
import { valueOrThrow } from "./throwing.ts";

// The compiler already refuses the wrong values that these functions refuse.
// They are for values that reach Hodos without a type, such as a part of
// `JSON.parse(body)`. Each returns its argument, or throws a plain Error whose
// cause is the failure.

const pathOrThrow = /* @__PURE__ */ valueOrThrow(pathFailure);
const nameOrThrow = /* @__PURE__ */ valueOrThrow(nameFailure);
const namesOrThrow = /* @__PURE__ */ valueOrThrow(namesFailure);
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

/** Requires an extension. */
const requireExtension = /* @__PURE__ */ flow(checkExtension, extensionOrThrow);

/**
 * Makes the `withExtension` of a target. Both checks run when the name
 * arrives, the extension first.
 */
export const checkedExtension = <T extends Target>(target: T) => {
  const requireOwnName = requireName(target);
  return (extension: Extension) =>
    (name: Segment<T>): Segment<T> => {
      const extend = withExtension<T>(requireExtension(extension));
      return extend(requireOwnName(name));
    };
};

/** Requires a relative directory of the same target as another one. */
export const requireDirectoryLike = <T extends Target>(
  empty: RelativeDirectory<T>,
) => requirePath(relativeDirectoryOf(targetOf(empty)));

/**
 * Joins the relative directories of the target of `empty`. The monoid of the
 * fp-ts adapter and the reducer of the Effect adapter share it.
 */
export const joinDirectoriesOf = <T extends Target>(
  empty: RelativeDirectory<T>,
) => {
  const requireDirectory = requireDirectoryLike(empty);
  return (
    left: RelativeDirectory<T>,
    right: RelativeDirectory<T>,
  ): RelativeDirectory<T> =>
    compose(requireDirectory(left), requireDirectory(right));
};
