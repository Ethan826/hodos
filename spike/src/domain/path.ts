import type { Segment } from "./segment.ts";
import { textOf } from "./segment.ts";
import { shownBy } from "./shown.ts";
import type { Start } from "./start.ts";
import { sameRoot, startAnchor, startRoot, startTarget } from "./start.ts";
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts";

/** What a path is made of. */
interface Parts<T extends Target, A extends Anchor, E extends Endpoint<T>> {
  readonly start: Start<T, A>;
  readonly endpoint: E;
  readonly segments: ReadonlyArray<Segment<T>>;
}

/**
 * An immutable path: where it starts, the names along it, and whether it
 * ends at a directory or a file (for URLs, with or without a trailing slash).
 *
 * Given `path: Path<"posix", "rel", "dir">`, `in out T` requires the exact
 * target so a path checked by POSIX rules cannot be treated as a path of
 * any target.
 * The first assignment compiles and the second fails.
 *
 * ```ts
 * const sameTargetPath: Path<"posix", "rel", "dir"> = path
 * const targetPath: Path<Target, "rel", "dir"> = path
 * ```
 *
 * `out A` lets a relative path be used where either anchor is accepted.
 *
 * ```ts
 * const anchorPath: Path<"posix", Anchor, "dir"> = path
 * ```
 *
 * `out E` lets a directory path be used where either endpoint is accepted.
 *
 * ```ts
 * const endpointPath: Path<"posix", "rel", Endpoint<"posix">> = path
 * ```
 *
 * Both allow `equals` to compare paths of the same target even when their
 * anchors or endpoints differ.
 */
export interface Path<
  in out T extends Target,
  out A extends Anchor,
  out E extends Endpoint<T>,
> {
  readonly [contents]: Parts<T, A, E>;
}

/** Any path of one target. */
export type AnyPath<T extends Target> = Path<T, Anchor, Endpoint<T>>;

/** The key that a path's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Path");

/** Makes a path from a dense list of names, keeping its own copy. */
export const makePath = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  parts: Parts<T, A, E>,
): Path<T, A, E> => {
  const segments = Object.freeze(Array.from(parts.segments));
  return Object.freeze({
    __proto__: shownPath,
    [contents]: Object.freeze({ ...parts, segments }),
  });
};

/**
 * Joins a relative path to a directory. The result starts where the base
 * starts and ends as the child ends. Grouping three joins in either order
 * gives the same path.
 */
export const compose = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
): Path<T, A, E> =>
  makePath({
    start: startOf(base),
    endpoint: endpointOf(child),
    segments: segmentsOf(base).concat(segmentsOf(child)),
  });

/**
 * Whether two paths of one target have the same root, the same endpoint
 * and the same names in the same order.
 *
 * The concrete target signatures let TypeScript infer the target of a
 * nested append. The last signature supports a caller with a type parameter.
 */
export const equals: {
  (left: AnyPath<"posix">, right: AnyPath<"posix">): boolean;
  (left: AnyPath<"win32">, right: AnyPath<"win32">): boolean;
  (left: AnyPath<"url">, right: AnyPath<"url">): boolean;
  (left: AnyPath<"native">, right: AnyPath<"native">): boolean;
  <T extends Target>(left: AnyPath<T>, right: AnyPath<NoInfer<T>>): boolean;
} = <T extends Target>(left: AnyPath<T>, right: AnyPath<NoInfer<T>>): boolean =>
  sameRoot(startOf(left), startOf(right))
  && endpointOf(left) === endpointOf(right)
  && sameTexts(textsOf(left), textsOf(right));

/** The target whose rules a path follows. */
export const targetOf = <T extends Target>(path: AnyPath<T>): T =>
  startTarget(path[contents].start);

/** Where a path starts. */
export const anchorOf = <T extends Target, A extends Anchor>(
  path: Path<T, A, Endpoint<T>>,
): A => startAnchor(path[contents].start);

/** The sealed starting location, for internal construction. */
export const startOf = <T extends Target, A extends Anchor>({
  [contents]: { start },
}: Path<T, A, Endpoint<T>>): Start<T, A> => start;

/**
 * Whether an unknown value is a path of exactly this target, anchor and
 * endpoint. It looks for the private key, so a value that only looks like a
 * path is refused. A path made by a second copy of Hodos is refused too,
 * because each copy has its own key.
 */
export const isPath =
  <T extends Target, A extends Anchor, E extends Endpoint<T>>(
    target: T,
    anchor: A,
    endpoint: E,
  ) =>
  (input: unknown): input is Path<T, A, E> =>
    isAnyPath(input)
    && targetOf(input) === target
    && anchorOf(input) === anchor
    && endpointOf(input) === endpoint;

/** Whether a path ends at a directory or a file, in its target's terms. */
export const endpointOf = <T extends Target, E extends Endpoint<T>>(
  path: Path<T, Anchor, E>,
): E => path[contents].endpoint;

/** The names along a path, in order. */
export const segmentsOf = <T extends Target>(
  path: AnyPath<T>,
): ReadonlyArray<Segment<T>> => path[contents].segments;

/** The texts of the names along a path, in order. */
const textsOf = <T extends Target>(path: AnyPath<T>): ReadonlyArray<string> =>
  segmentsOf(path).map(textOf);

/** Whether two lists hold the same texts in the same order. */
const sameTexts = (
  left: ReadonlyArray<string>,
  right: ReadonlyArray<string>,
): boolean => {
  const matchesRight = (text: string, index: number) => text === right[index];
  return left.length === right.length && left.every(matchesRight);
};

/** Whether an unknown value holds the private key of a path. */
export const isAnyPath = (input: unknown): input is AnyPath<Target> =>
  typeof input === "object" && input !== null && contents in input;

/** What `console.log` prints for a path. Another value stays as it is. */
const describePath = (value: unknown): unknown =>
  isAnyPath(value) ? shownParts(value) : value;

/** The parts of a path that inspection prints. */
const shownParts = <T extends Target>(path: AnyPath<T>) => ({
  target: targetOf(path),
  anchor: anchorOf(path),
  root: startRoot(startOf(path)),
  endpoint: endpointOf(path),
  names: textsOf(path),
});

/** The prototype of every path. */
const shownPath = /* @__PURE__ */ shownBy(describePath);
