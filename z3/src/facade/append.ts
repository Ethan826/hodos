import type { Path } from "../domain/path.ts";
import type { Direct, Piped } from "../features/append.ts";
import { isPiped } from "../features/append.ts";
import { checkChild, joinChecked } from "../features/checked-paths.ts";
import { pathOrThrow } from "./checked.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../domain/target.ts";

/**
 * Waits for a directory and appends the relative path `child` to it. Use it
 * in a pipe: `pipe(base, append(child))`. In every call style, a base that
 * is not a directory path, or a child that is not a relative path of the same
 * target, throws a plain Error whose `cause` has the code `NotAPath`. The
 * compiler refuses such a call, except for a copy that `structuredClone` made.
 */
export function append<T extends Target, E extends Endpoint<T>>(
  child: Path<T, "rel", E>,
): <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) => Path<T, A, E>;
/**
 * Appends a relative POSIX path to a POSIX directory. The concrete target
 * signatures let TypeScript infer the types of nested calls such as
 * `append(append(a, b), c)`.
 */
export function append<A extends Anchor, E extends Endpoint<"posix">>(
  base: Path<"posix", A, DirectoryEndpoint<"posix">>,
  child: Path<"posix", "rel", E>,
): Path<"posix", A, E>;
/** Appends a relative Windows path to a Windows directory. */
export function append<A extends Anchor, E extends Endpoint<"win32">>(
  base: Path<"win32", A, DirectoryEndpoint<"win32">>,
  child: Path<"win32", "rel", E>,
): Path<"win32", A, E>;
/** Appends a relative URL path to a URL directory. */
export function append<A extends Anchor, E extends Endpoint<"url">>(
  base: Path<"url", A, DirectoryEndpoint<"url">>,
  child: Path<"url", "rel", E>,
): Path<"url", A, E>;
/** Appends a relative native path to a native directory. */
export function append<A extends Anchor, E extends Endpoint<"native">>(
  base: Path<"native", A, DirectoryEndpoint<"native">>,
  child: Path<"native", "rel", E>,
): Path<"native", A, E>;
/** Appends the relative path `child` to a directory. */
export function append<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<NoInfer<T>, "rel", E>,
): Path<T, A, E>;
/** Joins paths in either call style, preserving the base's start. */
export function append<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(...paths: Piped<T, E> | Direct<T, A, E>) {
  return isPiped(paths) ? appending(...paths) : joining(...paths);
}

/** Checks the child at once, and waits for the base. */
const appending = <T extends Target, E extends Endpoint<T>>(
  child: Path<T, "rel", E>,
) => {
  const checked = pathOrThrow(checkChild(child));
  return <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) =>
    joining(base, checked);
};

/** Joins both paths, or throws the first fault. */
const joining = <T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
): Path<T, A, E> => pathOrThrow(joinChecked<T, A, E>(base, child));
