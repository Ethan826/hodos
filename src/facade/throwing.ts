import { flow, identity, pipe } from "../domain/flow.ts";
import type { Path } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { match } from "../domain/result.ts";
import type { Anchor, Endpoint, Target } from "../domain/target.ts";
import type { FailureCodes } from "../format/failure-message.ts";
import { failureMessage } from "../format/failure-message.ts";
import type { SafeReader, SafeResult } from "./safe-result.ts";

/**
 * A text reader that returns a path retaining the requested anchor and
 * endpoint, for example `Path<"posix", "abs", "file">`. On refusal it throws
 * a plain Error with the safe reader's failure as its cause.
 */
export type ThrowingReader<T extends Target> = <
  A extends Anchor,
  E extends Endpoint<T>,
>(
  anchor: A,
  endpoint: E,
  text: string,
) => Path<T, A, E>;

/**
 * Returns the admitted value or throws a plain Error with the safe result's
 * failure as its `cause`. The message lists only the failure codes, as in
 * "Hodos refused the input: InvalidName, DotSegment".
 *
 * This module is the only place in the library that throws. Neither the
 * message nor the cause holds the refused text, except for the fixed dot
 * names `.` and `..` in a DotSegment failure.
 */
export const dataOrThrow = <Data>(
  result: SafeResult<Data, FailureCodes>,
): Data => (result.success ? result.data : refuse(result.error));

/**
 * Makes a function like `dataOrThrow` for failures that need a message of
 * their own. The message must have no text from a caller, as above.
 */
export const dataOrThrowAs =
  <Failure extends object>(messageOf: (failure: Failure) => string) =>
  <Data>(result: SafeResult<Data, Failure>): Data =>
    result.success
      ? result.data
      : refuseAs(messageOf(result.error), result.error);

/**
 * Gives the value of a core result, or throws a plain Error whose cause is
 * the written failure. It is for a function that has no safe form.
 */
export const valueOrThrow = <Fault>(
  convert: (fault: Fault) => FailureCodes,
): (<Data>(result: Result<Data, Fault>) => Data) =>
  match({ onSuccess: identity, onFailure: flow(convert, refuse) });

/**
 * Takes a safe reader and returns a reader with the same path type.
 * On refusal throws a plain Error with the safe reader's failure as its
 * cause and a message listing only the failure codes.
 */
export const throwingReader =
  <T extends Target>(read: SafeReader<T>): ThrowingReader<T> =>
  (anchor, endpoint, text) =>
    pipe(read(anchor, endpoint, text), dataOrThrow);

const refuse = (cause: FailureCodes): never => {
  const message = failureMessage(cause);
  throw new Error(message, { cause });
};

const refuseAs = (message: string, cause: object): never => {
  throw new Error(message, { cause });
};
