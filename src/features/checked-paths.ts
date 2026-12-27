import { checkExtension } from "../domain/extension.ts";
import type { Extension, NotAnExtension } from "../domain/extension.ts";
import { flow, pipe } from "../domain/flow.ts";
import type { NotAName } from "../domain/name-kind.ts";
import { checkName } from "../domain/name-kind.ts";
import type { AnyPath, Path } from "../domain/path.ts";
import { compose, equals, targetOf } from "../domain/path.ts";
import type { RelativeDirectory } from "../domain/path-instances.ts";
import type { NotAPath, PathKind } from "../domain/path-kind.ts";
import {
  checkAnyPath,
  checkPath,
  directoryPathOf,
  pathOf,
  relativeDirectoryOf,
  relativePathOf,
} from "../domain/path-kind.ts";
import type { Result } from "../domain/result.ts";
import { flatMap, map } from "../domain/result.ts";
import { withExtension } from "../domain/segment.ts";
import type { Segment } from "../domain/segment.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../domain/target.ts";

// TypeScript refuses most of the values that these functions refuse. The rest
// have lost their type, such as a part of `JSON.parse(body)`, or kept it
// without the private key, such as a copy by `structuredClone`.

/** Keeps a path that is of a certain kind for its own target. */
const checkOwnKind =
  (kindOf: (target: Target) => PathKind) =>
  <T extends Target, A extends Anchor, E extends Endpoint<T>>(
    path: Path<T, A, E>,
  ): Result<Path<T, A, E>, NotAPath> => {
    const checkKind = () => {
      const check = checkPath(kindOf(targetOf(path)));
      return check(path);
    };
    const checkBoth = flow(checkAnyPath<typeof path>, flatMap(checkKind));
    return checkBoth(path);
  };

/** Keeps a path that can be appended: a relative path of any target. */
export const checkChild = /* @__PURE__ */ checkOwnKind(relativePathOf);

/** Keeps a path that another can be appended to. */
const checkBase = /* @__PURE__ */ checkOwnKind(directoryPathOf);

/**
 * Joins a relative path to a directory of the same target. It gives the fault
 * of the base first, and then that of the child.
 */
export const joinChecked = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
): Result<Path<T, A, E>, NotAPath> => {
  const checkSameTarget = () => {
    const check = checkPath(relativePathOf(targetOf(base)));
    return check(child);
  };
  const join = () => compose(base, child);
  const joinChild = flow(checkSameTarget, map(join));
  const joinBoth = flow(checkBase, flatMap(joinChild));
  return joinBoth(base);
};

/** Compares two paths, and refuses a second path of another target. */
export const equalsChecked = <T extends Target>(
  left: AnyPath<T>,
  right: AnyPath<NoInfer<T>>,
): Result<boolean, NotAPath> => {
  const checkSameTarget = () => {
    const check = checkPath(pathOf(targetOf(left)));
    return check(right);
  };
  const compare = () => equals<T>(left, right);
  const compareRight = flow(checkSameTarget, map(compare));
  const compareBoth = flow(checkAnyPath, flatMap(compareRight));
  return compareBoth(left);
};

/** Keeps a relative directory of the same target as another one. */
export const checkDirectoryLike = <T extends Target>(
  empty: RelativeDirectory<T>,
) => checkPath(relativeDirectoryOf(targetOf(empty)));

/** Joins two relative directories of the target of `empty`. */
export const joinDirectoriesLike = <T extends Target>(
  empty: RelativeDirectory<T>,
) => {
  const check = checkDirectoryLike(empty);
  return (
    left: RelativeDirectory<T>,
    right: RelativeDirectory<T>,
  ): Result<RelativeDirectory<T>, NotAPath> => {
    const checkRight = () => check(right);
    const join = () => compose(left, right);
    return pipe(left, check, flatMap(checkRight), map(join));
  };
};

/**
 * Checks an extension, and gives the function that adds it to a name of the
 * target. So the extension is always checked before the name.
 */
export const extendChecked =
  <T extends Target>(target: T) =>
  (
    extension: Extension,
  ): Result<
    (name: Segment<T>) => Result<Segment<T>, NotAName>,
    NotAnExtension
  > => {
    const extendWith = (checked: Extension) => (name: Segment<T>) =>
      pipe(name, checkName(target), map(withExtension<T>(checked)));
    return pipe(extension, checkExtension, map(extendWith));
  };
