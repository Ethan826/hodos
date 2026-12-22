import type { Path } from "../domain/path.ts"
import { endpointOf, makePath, segmentsOf } from "../domain/path.ts"
import { toPosix } from "../domain/segment.ts"
import type { Endpoint } from "../domain/target.ts"

/**
 * The same relative path on POSIX, with the same names. It cannot fail,
 * because every valid Windows name is a valid POSIX name. Build a path with
 * `win32` and convert it here to use it on both systems. An absolute path has
 * no counterpart, because POSIX has no drives or shares.
 */
export const fromWin32 = <E extends Endpoint<"win32">>(
  path: Path<"win32", "rel", E>,
): Path<"posix", "rel", E> =>
  makePath({
    target: "posix",
    root: [],
    anchor: "rel",
    endpoint: endpointOf(path),
    segments: segmentsOf(path).map(toPosix),
  })
