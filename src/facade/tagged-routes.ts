import { flow } from "../domain/flow.ts";
import * as sentences from "../format/describe-route-failure.ts";
import { codedFailure } from "../format/tagged-route-failure.ts";

// What the entries for routes share if the failures in their results have a
// `_tag`. The failures of a description are thrown, and have a `code`.

export type { NotARoute } from "../domain/invalid-route.ts";
export type { InvalidSegment } from "../domain/invalid-segment.ts";
export type {
  InvalidRoute,
  NoCommonPattern,
  NotAFunction,
} from "../format/coded-route-failure.ts";
export type { InvalidPath } from "../format/invalid-path.ts";
export type {
  UnreadableParameter,
  UnreadableRoute,
  UnwritableParameter,
  UnwritableRoute,
} from "../format/invalid-route-values.ts";
export type { RouteFailure } from "../format/tagged-route-failure.ts";

/**
 * Says in English why something about a route was refused, for a person who
 * reads a log. A sentence can change in any version, so a program should look
 * at `_tag` instead. A name that the route declares stands in quotes, and one
 * with a new line stays on one line. A refused name has only its place. A
 * sentence can repeat `.` or `..` from a URL, and anything the program's own
 * conversion put in `expected`.
 *
 * Names, items and values are counted from 1 in a sentence, and from 0 in the
 * `position` of the failure. An index of a character counts from 0 in both, as
 * in `text[index]`.
 *
 * It takes the failure of a result, which has a `_tag`, and also the `cause`
 * of an Error that a function of this entry throws, such as `route` or `parts`.
 * That one has a `code`.
 * A program without types can pass anything. For something that is not an
 * object, or has a `_tag` or `code` that this version does not know, the
 * sentence says that. An object with a known one must have the fields of that
 * failure.
 */
export const describeFailure = /* @__PURE__ */ flow(
  codedFailure,
  sentences.describeFailure,
);
