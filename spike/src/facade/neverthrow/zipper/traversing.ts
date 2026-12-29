import type { Given, Waiting } from "../../../domain/route-zipper.ts";
import type { Result } from "neverthrow";
import { err, ok, okAsync, ResultAsync } from "neverthrow";
import { flow, identity, pipe } from "../../../domain/flow.ts";
import * as core from "../../../domain/result.ts";
import { traverseList } from "../../../domain/traverse-list.ts";
import { traverseResults } from "../../../domain/traverse-results.ts";
import type { Applicative } from "../../../domain/type-classes.ts";
import type { TypeLambda } from "../../../domain/type-lambda.ts";
import { traversalOrThrow } from "../../zipper/changing.ts";

/**
 * Calls `step` with the value of every entry of the whole tree, and collects
 * what it returns in a zipper with the same names, order, and focus. The
 * order of the calls is that of an indented list, from the top: an entry,
 * then the entries below it. If a step fails, that failure is the result, and
 * `step` is not called again.
 */
export const traverse = <N, A, B, E, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => Result<B, E>,
): Result<Given<N, B, W>, E> => {
  const traversal = traversalOrThrow(focused, step);
  const collect = traverseResults(flow(traversal.step, toCore<B, E>));
  const succeed = (values: Given<N, B, W>): Result<Given<N, B, W>, E> =>
    ok(values);
  const refuse = (error: E): Result<Given<N, B, W>, E> => err(error);
  return pipe(
    collect(traversal.values),
    core.map(traversal.put<B>),
    core.match({ onSuccess: succeed, onFailure: refuse }),
  );
};

/**
 * Turns a tree of results into one result with a tree. It is `traverse` with
 * a step that changes nothing.
 */
export const sequence = <N, B, E, W>(
  focused: Waiting<N, Result<B, E>, W>,
): Result<Given<N, B, W>, E> =>
  traverse<N, Result<B, E>, B, E, W>(focused, identity);

/**
 * Does what `traverse` does with a step that gives a `ResultAsync`, such as
 * one that reads a file. It runs one step at a time: `step` is called for an
 * entry when the entry before it has succeeded, and not again after a
 * failure.
 *
 * The first call also waits a moment, so a step that throws is treated in the
 * same way for every entry: the `ResultAsync` is rejected with what was
 * thrown, as neverthrow does for a function that throws in `andThen`. It is
 * not one of the failures of type `E`. Await it, and the error is thrown.
 */
export const traverseAsync = <N, A, B, E, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => ResultAsync<B, E>,
): ResultAsync<Given<N, B, W>, E> => {
  const traversal = traversalOrThrow(focused, step);
  const waitingStep = (value: A) => () => traversal.step(value);
  const overList = traverseList(waitingApplicative);
  const collect = overList<E, A, B>(waitingStep);
  const run = collect(traversal.values);
  const start = okAsync<null, E>(null);
  return start.andThen(run).map(traversal.put<B>);
};

/**
 * Turns a tree of `ResultAsync`s into one with a tree. The work of each has
 * started already, so this cannot limit how many run at once. It uses
 * `ResultAsync.combine` of neverthrow, which waits for all of them and gives
 * the first failure in the order of the tree. To start the work one by one,
 * use `traverseAsync`. For a tree of functions that start it, that is
 * `traverseAsync(focused, start => start())`.
 */
export const sequenceAsync = <N, B, E, W>(
  focused: Waiting<N, ResultAsync<B, E>, W>,
): ResultAsync<Given<N, B, W>, E> => {
  const traversal = traversalOrThrow<
    N,
    ResultAsync<B, E>,
    ResultAsync<B, E>,
    W
  >(focused, identity);
  return ResultAsync.combine(traversal.values).map(traversal.put<B>);
};

/** A `ResultAsync` that has not started. */
interface WaitingLambda extends TypeLambda {
  readonly type: () => ResultAsync<this["Value"], this["Fixed"]>;
}

/** Runs what is on the left first, and what is on the right only after it. */
const waitingApplicative: Applicative<WaitingLambda> = {
  of: value => () => okAsync(value),
  map: change => start => () => start().map(change),
  ap: argument => change => () =>
    change().andThen(apply => argument().map(apply)),
};

const toCore = <B, E>(result: Result<B, E>): core.Result<B, E> =>
  result.isOk() ? core.succeed(result.value) : core.fail(result.error);
