import { flow, pipe } from "../domain/flow.ts";
import type { InvalidPath as PathFault } from "../format/invalid-path.ts";
import type { Path } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { fail, match, succeed } from "../domain/result.ts";
import type { Anchor, Endpoint, Target } from "../domain/target.ts";
import type { Reader } from "../format/parse.ts";
import type { InvalidPath } from "../format/coded-failure.ts";

/**
 * A successful value or the first failure. Check `success` before reading
 * the result. If it is true, `data` holds the admitted value. If it is
 * false, `error` holds the failure.
 *
 * @example
 * ```ts
 * const result = posix.safeSegment("a")
 * if (result.success) {
 *   console.log(textOf(result.data))
 * } else {
 *   console.log(result.error.code)
 * }
 * ```
 */
export type SafeResult<Data, Failure> =
  | { readonly success: true; readonly data: Data }
  | { readonly success: false; readonly error: Failure };

/**
 * A text reader that returns a SafeResult. Asking for an absolute POSIX
 * file gives `Path<"posix", "abs", "file">` in `data` on success.
 * The requested anchor and endpoint are retained in the path type.
 */
export type SafeReader<T extends Target> = <
  A extends Anchor,
  E extends Endpoint<T>,
>(
  anchor: A,
  endpoint: E,
  text: string,
) => SafeResult<Path<T, A, E>, InvalidPath<T>>;

/** Converts the core's result to a public result, writing its failure. */
export const toSafe =
  <Fault, Failure>(convert: (fault: Fault) => Failure) =>
  <Data>(result: Result<Data, Fault>): SafeResult<Data, Failure> =>
    pipe(
      result,
      match({
        onSuccess: safeSuccess<Data>,
        onFailure: flow(convert, safeFailure),
      }),
    );

/** Converts a public result to a core result, preserving its data or error. */
export const fromSafe = <Data, Failure>(
  result: SafeResult<Data, Failure>,
): Result<Data, Failure> =>
  result.success ? succeed(result.data) : fail(result.error);

/** Converts a reader's result while retaining its exact path type. */
export const safeReader =
  <T extends Target>(
    read: Reader<T>,
    convert: (fault: PathFault<T>) => InvalidPath<T>,
  ): SafeReader<T> =>
  (anchor, endpoint, text) =>
    pipe(read(anchor, endpoint, text), toSafe(convert));

/** Wraps a value in a successful public result. */
const safeSuccess = <Data>(data: Data): SafeResult<Data, never> => ({
  success: true,
  data,
});

/** Wraps a caller's failure reason in a failed public result. */
const safeFailure = <Failure>(error: Failure): SafeResult<never, Failure> => ({
  success: false,
  error,
});
