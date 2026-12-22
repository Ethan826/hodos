import type { Path } from "../domain/path.ts"
import { compose } from "../domain/path.ts"
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../domain/target.ts"

type Piped<T extends Target, E extends Endpoint<T>> = readonly [
  child: Path<T, "rel", E>,
]

type Direct<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
> = readonly [
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
]

/**
 * Appends a relative path to a directory. It cannot fail. Call it directly,
 * `append(base, child)`, or in a pipe, `pipe(base, append(child))`.
 */
export function append<T extends Target, E extends Endpoint<T>>(
  child: Path<T, "rel", E>,
): <A extends Anchor>(base: Path<T, A, DirectoryEndpoint<T>>) => Path<T, A, E>
export function append<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<NoInfer<T>, "rel", E>,
): Path<T, A, E>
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
