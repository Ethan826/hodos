import type { AnyPath } from "./path.ts";
import { anchorOf, endpointOf, isAnyPath, targetOf } from "./path.ts";
import type { Result } from "./result.ts";
import { fail, succeed } from "./result.ts";
import type { TaggedUnion } from "./tagged.ts";
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts";

/**
 * What a function needed of a path. It has the target, and the anchor or the
 * endpoint only when the function takes no other.
 */
export interface ExpectedPath {
  readonly target: Target;
  readonly anchor?: Anchor;
  readonly endpoint?: Endpoint<Target>;
}

/**
 * The input is not a path that the function takes. TypeScript refuses such a
 * call, but a value of type `any` can still arrive. `structuredClone(path)`
 * has the type of a path and is an empty object, because the copy loses the
 * private key.
 *
 * `expected` is present when the input is a path of another kind, such as a
 * Windows path where a POSIX path belongs. It is missing when the input is no
 * path at all.
 */
export type NotAPath = TaggedUnion<{ NotAPath: { expected?: ExpectedPath } }>;

/** The paths that a function takes, and how it describes them. */
export interface PathKind {
  readonly expected: ExpectedPath;
  readonly accepts: (path: AnyPath<Target>) => boolean;
}

/** Every path of a target. */
export const pathOf = (target: Target): PathKind => ({
  expected: { target },
  accepts: path => targetOf(path) === target,
});

/** The relative paths of a target. */
export const relativePathOf = (target: Target): PathKind => ({
  expected: { target, anchor: "rel" },
  accepts: path => targetOf(path) === target && anchorOf(path) === "rel",
});

/** The directories of a target, which are the paths that can be appended to. */
export const directoryPathOf = (target: Target): PathKind => {
  const endpoint = directoryWords[target];
  return {
    expected: { target, endpoint },
    accepts: path => targetOf(path) === target && endpointOf(path) === endpoint,
  };
};

/** The relative directories of a target, which can be joined in any number. */
export const relativeDirectoryOf = (target: Target): PathKind => {
  const relative = relativePathOf(target);
  const directory = directoryPathOf(target);
  return {
    expected: { ...relative.expected, ...directory.expected },
    accepts: path => relative.accepts(path) && directory.accepts(path),
  };
};

/**
 * Keeps a path of the required kind. Checking its target, anchor or endpoint
 * takes the same work regardless of how many names the path holds.
 */
export const checkPath =
  (kind: PathKind) =>
  <P>(input: P): Result<P, NotAPath> => {
    if (!isAnyPath(input)) return fail(notAPath());
    return kind.accepts(input) ? succeed(input) : fail(anotherKind(kind));
  };

/** Keeps an input that is a path of any target. */
export const checkAnyPath = <P>(input: P): Result<P, NotAPath> =>
  isAnyPath(input) ? succeed(input) : fail(notAPath());

/** The failure of an input that is no path. */
export const notAPath = (): NotAPath => ({ _tag: "NotAPath" });

/**
 * Reports the required kind of path. Each failure gets a copy so its caller
 * cannot change the description for later calls.
 */
const anotherKind = ({ expected }: PathKind): NotAPath => ({
  _tag: "NotAPath",
  expected: { ...expected },
});

/** The words for a path that ends at a directory, as their type has them. */
const directoryWords: { readonly [T in Target]: DirectoryEndpoint<T> } = {
  posix: "dir",
  win32: "dir",
  url: "trailingSlash",
  native: "dir",
};
