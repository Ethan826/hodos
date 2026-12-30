import * as E from "fp-ts/lib/Either.js";
import { flow, pipe } from "fp-ts/lib/function.js";
import * as W from "fp-ts/lib/Writer.js";
import { isTagged } from "../../src/domain/is-tagged.ts";
import type {
  RouteFailure,
  RouteValues,
  UnreadableRoute,
} from "../../src/facade/fp-ts/routes/index.ts";
import {
  describeFailure,
  integer,
  optional,
  param,
  parse,
  render,
  route,
} from "../../src/facade/fp-ts/routes/index.ts";
import type { Answer, Incoming } from "./route-server.ts";
import { badRequest, broken, notFound } from "./route-server.ts";

type Log = ReadonlyArray<string>;

const order = route(["orders", param("id", integer)], {
  page: optional(integer),
});

const nextPage = ({
  path,
  query: { page = 1 },
}: RouteValues<typeof order>) => ({
  path,
  query: { page: page + 1 },
});

const linked = (link: string): Answer => ({
  status: 200,
  body: "Next: " + link,
});

/** Pairs an answer with the lines for the log. */
const refusedWith =
  (answer: Answer) =>
  (failure: RouteFailure): W.Writer<Log, Answer> =>
  () => [answer, [describeFailure(failure)]];

const answered =
  (answer: Answer): W.Writer<Log, Answer> =>
  () => [answer, []];

const showOrder = flow(
  nextPage,
  render(order),
  E.match(refusedWith(broken), flow(linked, answered)),
);

const isOtherPath = isTagged("NoMatch");
const isBadName = isTagged("InvalidPathValue");

/** Another path, or a bad value in it, is a 404. Every other fault is a 400. */
const answerTo = (failure: UnreadableRoute): Answer =>
  isOtherPath(failure) || isBadName(failure) ? notFound : badRequest;

const refuse = (failure: UnreadableRoute) =>
  pipe(failure, refusedWith(answerTo(failure)));

/** Answers one request, and gives the lines for the log beside the answer. */
export const handle = ({ url }: Incoming): W.Writer<Log, Answer> =>
  pipe(url, parse(order), E.match(refuse, showOrder));
