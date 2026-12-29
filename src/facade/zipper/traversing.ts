import type { Given, Waiting } from "../../domain/route-zipper.ts";
import { flow, identity, pipe } from "../../domain/flow.ts";
import type { Result } from "../../domain/result.ts";
import { fail, map, match, succeed } from "../../domain/result.ts";
import { traverseResults } from "../../domain/traverse-results.ts";
import type { SafeResult } from "../safe-result.ts";
import { safeFailure, safeSuccess } from "../safe-result.ts";
import { traversalOrThrow } from "./changing.ts";

/**
 * Calls `step` with the value of every entry of the whole tree, and collects
 * the data that it returns in a zipper with the same names, order, and focus.
 * The order of the calls is that of an indented list, from the top: an entry,
 * then the entries below it. It does not depend on the focus. If a step
 * fails, that failure is the result, and `step` is not called again.
 *
 * To work out the new value from more than the old one, use `extend` first.
 *
 * It throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotAFunction` for a value of the wrong kind.
 */
export const safeTraverse = <N, A, B, E, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => SafeResult<B, E>,
): SafeResult<Given<N, B, W>, E> => {
  const traversal = traversalOrThrow(focused, step);
  const collect = traverseResults(flow(traversal.step, toResult<B, E>));
  return pipe(
    collect(traversal.values),
    map(traversal.put<B>),
    match({
      onSuccess: safeSuccess<Given<N, B, W>>,
      onFailure: safeFailure<E>,
    }),
  );
};

/**
 * Turns a tree of results into one result with a tree. It is `safeTraverse`
 * with a step that changes nothing.
 */
export const safeSequence = <N, B, E, W>(
  focused: Waiting<N, SafeResult<B, E>, W>,
): SafeResult<Given<N, B, W>, E> =>
  safeTraverse<N, SafeResult<B, E>, B, E, W>(focused, identity);

const toResult = <Data, Failure>(
  result: SafeResult<Data, Failure>,
): Result<Data, Failure> =>
  result.success ? succeed(result.data) : fail(result.error);
