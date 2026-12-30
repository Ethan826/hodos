import { pipe } from "../../src/domain/flow.ts";
import type {
  RouteFailure,
  RouteValues,
  UnreadableRoute,
} from "../../src/facade/neverthrow/routes/index.ts";
import {
  describeFailure,
  integer,
  optional,
  param,
  parse,
  render,
  route,
} from "../../src/facade/neverthrow/routes/index.ts";
import type { Answer, Incoming } from "./route-server.ts";
import { badRequest, broken, notFound } from "./route-server.ts";

/** Writes a line for the people who run the program. */
type Log = (line: string) => void;

const order = route(["orders", param("id", integer)], {
  page: optional(integer),
});

const linkToNext = ({ path, query: { page = 1 } }: RouteValues<typeof order>) =>
  render(order, { path, query: { page: page + 1 } });

const linked = (link: string): Answer => ({
  status: 200,
  body: "Next: " + link,
});

/** Logs why, and gives the answer that says nothing about it. */
const refusedWith =
  (log: Log, answer: Answer) =>
  (failure: RouteFailure): Answer => {
    log(describeFailure(failure));
    return answer;
  };

/** Another path, or a bad value in it, is a 404. Every other fault is a 400. */
const answerTo = ({ code }: UnreadableRoute): Answer =>
  code === "NoMatch" || code === "InvalidPathValue" ? notFound : badRequest;

/** Answers one request. */
export const handle =
  (log: Log) =>
  ({ url }: Incoming): Answer => {
    const showOrder = (values: RouteValues<typeof order>) =>
      linkToNext(values).match(linked, refusedWith(log, broken));
    const refuse = (failure: UnreadableRoute) =>
      pipe(failure, refusedWith(log, answerTo(failure)));
    return parse(order, url).match(showOrder, refuse);
  };
