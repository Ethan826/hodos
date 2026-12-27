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
 * with a new line stays on one line. A refused name has only its place. No
 * sentence has text from a URL, unless the program's own conversion puts it
 * into `expected`.
 *
 * Names, items and values are counted from 1 in a sentence, and from 0 in the
 * `position` of the failure. An index of a character counts from 0 in both, as
 * in `text[index]`.
 *
 * It takes the failure of a result, which has a `_tag`, and also the `cause`
 * of an Error that `route`, `append` or `pattern` throws, which has a `code`.
 * A program without types can pass anything. For something that is no failure
 * of this version, the sentence says that.
 */
export const describeFailure = /* @__PURE__ */ flow(
  codedFailure,
  sentences.describeFailure,
);
