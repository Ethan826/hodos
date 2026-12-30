import { Context, Effect, pipe } from "effect";
import type {
  RouteFailure,
  RouteValues,
} from "../../src/facade/effect/routes/index.ts";
import {
  describeFailure,
  integer,
  optional,
  param,
  parse,
  render,
  route,
} from "../../src/facade/effect/routes/index.ts";
import type { Answer, Incoming } from "./route-server.ts";
import { badRequest, broken, notFound } from "./route-server.ts";

/** Where the program writes a line for the people who run it. */
export class Log extends Context.Service<
  Log,
  { readonly write: (line: string) => Effect.Effect<void> }
>()("orders/Log") {}

const order = route(["orders", param("id", integer)], {
  page: optional(integer),
});

const linkToNext = ({ path, query: { page = 1 } }: RouteValues<typeof order>) =>
  render(order, { path, query: { page: page + 1 } });

/** Logs why, and gives the answer that says nothing about it. */
const answerWith = (answer: Answer) =>
  Effect.fn("answerWith")(function* (failure: RouteFailure) {
    const log = yield* Log;
    yield* log.write(describeFailure(failure));
    return answer;
  });

/**
 * Shows an order, with a link to the next page. A link that cannot be written
 * is a mistake in the program, so its failure ends here, before `handle` looks
 * for the failures of the request.
 */
const showOrder = Effect.fn("showOrder")(
  function* (values: RouteValues<typeof order>) {
    const link = yield* Effect.fromResult(linkToNext(values));
    const answer: Answer = { status: 200, body: "Next: " + link };
    return answer;
  },
  Effect.catch(answerWith(broken)),
);

/**
 * Answers one request. A URL of another route has the tag `NoMatch`, and a bad
 * number in the path has `InvalidPathValue`. Both are a plain 404. Every other
 * fault of a URL is a 400.
 */
export const handle = ({ url }: Incoming): Effect.Effect<Answer, never, Log> =>
  pipe(
    parse(order, url),
    Effect.fromResult,
    Effect.flatMap(showOrder),
    Effect.catchTag(["NoMatch", "InvalidPathValue"], answerWith(notFound)),
    Effect.catch(answerWith(badRequest)),
  );
