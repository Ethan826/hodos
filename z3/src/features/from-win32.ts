import type { Path } from "../domain/path.ts";
import { endpointOf, makePath, segmentsOf } from "../domain/path.ts";
import { toPosix } from "../domain/segment.ts";
import { relativeStart } from "../domain/start.ts";
import type { Endpoint } from "../domain/target.ts";

/** Converts a relative Windows path to POSIX, preserving its names and end. */
export const fromWin32 = <E extends Endpoint<"win32">>(
  path: Path<"win32", "rel", E>,
): Path<"posix", "rel", E> =>
  makePath({
    start: relativeStart("posix"),
    endpoint: endpointOf(path),
    segments: segmentsOf(path).map(toPosix),
  });
