import * as core from "../domain/path.ts";
import type { AnyPath } from "../domain/path.ts";
import type { Target } from "../domain/target.ts";
import { textOf as readText } from "../domain/segment.ts";
import { equalsChecked } from "../features/checked-paths.ts";
import { pathOrThrow, requireAnyName, requireAnyPath } from "./checked.ts";

/**
 * Whether two paths of one target have the same root, the same endpoint and
 * the same names in the same order. A value that is not a path, or a second
 * path of another target than the first, throws a plain Error whose `cause`
 * has the code `NotAPath`.
 */
export const equals: typeof core.equals = <T extends Target>(
  left: AnyPath<T>,
  right: AnyPath<NoInfer<T>>,
): boolean => pathOrThrow(equalsChecked<T>(left, right));

/**
 * The target whose rules a path follows.
 * A value that is not a path throws a plain Error whose `cause` has the code
 * `NotAPath`.
 */
export const targetOf: typeof core.targetOf = path =>
  core.targetOf(requireAnyPath(path));

/**
 * Where a path starts.
 * A value that is not a path throws a plain Error whose `cause` has the code
 * `NotAPath`.
 */
export const anchorOf: typeof core.anchorOf = path =>
  core.anchorOf(requireAnyPath(path));

/**
 * Whether a path ends at a directory or a file, in its target's terms.
 * A value that is not a path throws a plain Error whose `cause` has the code
 * `NotAPath`.
 */
export const endpointOf: typeof core.endpointOf = path =>
  core.endpointOf(requireAnyPath(path));

/**
 * The names along a path, in order.
 * A value that is not a path throws a plain Error whose `cause` has the code
 * `NotAPath`.
 */
export const segmentsOf: typeof core.segmentsOf = path =>
  core.segmentsOf(requireAnyPath(path));

/**
 * The exact text of a name. A value that is not a name throws a plain Error
 * whose `cause` has the code `NotAName`.
 */
export const textOf: typeof readText = name => readText(requireAnyName(name));
