/**
 * What a program with routes reads from a request. In Node this `url` is the
 * path and the query as the client sent them, such as `/orders/7?page=2`. Pass
 * that text to `parse`. `new URL` would first remove `.` and `..` from it.
 */
export interface Incoming {
  readonly url: string;
}

/** The status and text that a client gets. */
export interface Answer {
  readonly status: number;
  readonly body: string;
}

/** The log keeps the reason. The visitor learns only that nothing is there. */
export const notFound: Answer = { status: 404, body: "Not found" };

/** The request URL is malformed or has a query the route refuses. */
export const badRequest: Answer = { status: 400, body: "Bad request" };

/** The answer for a mistake in the program itself. */
export const broken: Answer = { status: 500, body: "Something went wrong" };

/** One request, the answer to it and the lines that the log gets. */
export interface Exchange {
  readonly url: string;
  readonly answer: Answer;
  readonly log: ReadonlyArray<string>;
}

const expectedNotFound = { status: 404, body: "Not found" };
const expectedBadRequest = { status: 400, body: "Bad request" };
const expectedServerError = { status: 500, body: "Something went wrong" };

/** What each of the three programs has to answer. */
export const exchanges: ReadonlyArray<Exchange> = [
  {
    url: "/orders/7?page=2",
    answer: { status: 200, body: "Next: /orders/7?page=3" },
    log: [],
  },
  {
    url: "/orders/7",
    answer: { status: 200, body: "Next: /orders/7?page=2" },
    log: [],
  },
  {
    url: "/orders/7/x",
    answer: expectedNotFound,
    log: ["The route ends before name 3 of the URL."],
  },
  {
    url: "/orders/x",
    answer: expectedNotFound,
    log: ['The path parameter "id" is wrong. Expected a whole number.'],
  },
  {
    url: "/orders/7?page=two",
    answer: expectedBadRequest,
    log: ['The query parameter "page" is wrong. Expected a whole number.'],
  },
  {
    url: "/orders/7?utm=1",
    answer: expectedBadRequest,
    log: ["The URL has a query parameter that the route does not declare."],
  },
  {
    url: "/orders/7#a",
    answer: expectedBadRequest,
    log: ['The URL has a "#", and a route has no fragment. It is at index 9.'],
  },
  {
    url: "/orders/7?page=9007199254740991",
    answer: expectedServerError,
    log: ['The query parameter "page" is wrong. Expected a whole number.'],
  },
];
