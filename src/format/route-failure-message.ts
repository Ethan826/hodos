import type { RouteFailure } from "./coded-route-failure.ts";
import { codesOf, prefix, separator } from "./failure-message.ts";

const codeOf = ({ code }: { readonly code: string }): string => code;

/**
 * Writes only the codes of a route's failure, so that the message of an error
 * has no text from a URL. The codes inside a failure follow its own code, as
 * in "InvalidQuery, MissingParameter" and "InvalidPath, InvalidName,
 * DotSegment". A query has at most one fault for each parameter that the route
 * declares, so whoever sends a URL cannot make the message long.
 */
export const routeFailureMessage = (failure: RouteFailure): string =>
  prefix + [failure.code, ...innerCodes(failure)].join(separator);

const innerCodes = (failure: RouteFailure): ReadonlyArray<string> => {
  if ("reason" in failure) return codesOf(failure.reason);
  return "failures" in failure ? failure.failures.map(codeOf) : [];
};
