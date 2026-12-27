import type { Path } from "../domain/path.ts";
import { compose } from "../domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../domain/target.ts";

/** The arguments of `append(child)`, which waits for the base. */
export type Piped<T extends Target, E extends Endpoint<T>> = readonly [
  child: Path<T, "rel", E>,
];

/** The arguments of `append(base, child)`, which joins them at once. */
export type Direct<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
> = readonly [base: Path<T, A, DirectoryEndpoint<T>>, child: Path<T, "rel", E>];

/**
 * Waits for a directory and appends the relative path `child` to it. It
 * cannot fail. Use it in a pipe: `pipe(base, append(child))`.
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
/** Appends the relative path `child` to a directory. It cannot fail. */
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
  return isPiped(paths) ? appending(...paths) : compose(...paths);
}

/** Whether `append` got the child alone and has to wait for the base. */
export const isPiped = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  paths: Piped<T, E> | Direct<T, A, E>,
): paths is Piped<T, E> => paths.length === 1;

/** Fixes the child and waits for the base. */
const appending =
  <T extends Target, E extends Endpoint<T>>(child: Path<T, "rel", E>) =>
  <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) =>
    compose(base, child);
