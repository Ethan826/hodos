import type { Path } from "../domain/path.ts"
import { compose } from "../domain/path.ts"
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../domain/target.ts"

/** The arguments of `append(child)`, which waits for the base. */
type Piped<T extends Target, E extends Endpoint<T>> = readonly [
  child: Path<T, "rel", E>,
]

/** The arguments of `append(base, child)`, which joins them at once. */
type Direct<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
> = readonly [
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
]

/**
 * Waits for a directory and appends the relative path `child` to it. It
 * cannot fail. Use it in a pipe: `pipe(base, append(child))`.
 */
export function append<T extends Target, E extends Endpoint<T>>(
  child: Path<T, "rel", E>,
): <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) => Path<T, A, E>
/** Appends the relative path `child` to a directory. It cannot fail. */
export function append<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<NoInfer<T>, "rel", E>,
): Path<T, A, E>
/** Joins paths in either call style, preserving the base's start. */
export function append<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(...paths: Piped<T, E> | Direct<T, A, E>) {
  return paths.length === 1 ? appending(...paths) : compose(...paths)
}

/** Fixes the child and waits for the base. */
const appending =
  <T extends Target, E extends Endpoint<T>>(child: Path<T, "rel", E>) =>
  <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) =>
    compose(base, child)
