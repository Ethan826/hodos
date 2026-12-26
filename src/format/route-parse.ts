import { flow, pipe } from "../domain/flow.ts";
import { isNonEmpty } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import {
  fail,
  filterOrFail,
  flatMap,
  flip,
  fromOption,
  map,
  mapError,
  succeed,
} from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { routeParts } from "../domain/route.ts";
import { refuseMatch } from "../domain/segment-rules.ts";
import { isText, notText } from "../domain/text.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";
import { readPairs } from "./query-text.ts";
import type { QueryReading } from "./query-values.ts";
import { readQuery } from "./query-values.ts";
import type { Values } from "./route-entries.ts";
import { readPath } from "./route-path.ts";
import { renderRoute } from "./route-render.ts";

/** What a URL says about a route. */
export interface ExactReading {
  readonly path: Values;
  readonly query: Values;
}

/** The same, with the parameters that the route does not know. */
export type LenientReading = ExactReading & QueryReading;

/** Where a path ends: at the first `?`, or at the end of the text. */
const pathEnd = /\?|$/u;

const fragmentStart = /#/u;
const asciiControl = /(?=\p{ASCII})\p{Cc}/u;

/**
 * Reads the text that `renderRoute` writes, and no other. It reads the text
 * leniently, writes the values again and compares the two texts.
 */
export const parseRoute = (
  route: AnyRoute,
  text: string,
): Result<ExactReading, UnreadableRoute> => {
  const otherSpelling = (): UnreadableRoute => ({ _tag: "OtherSpelling" });
  const isSame = (again: string) => again === text;
  const compare = ({ path, query }: LenientReading) =>
    pipe(
      renderRoute(route, { path, query }),
      mapError(otherSpelling),
      filterOrFail(isSame, otherSpelling),
      map(() => ({ path, query })),
    );
  return pipe(
    parseRouteLenient(route, text),
    flatMap(refuseUnknown),
    flatMap(compare),
  );
};

const refuseUnknown = (
  reading: LenientReading,
): Result<LenientReading, UnreadableRoute> =>
  isNonEmpty(reading.unknown)
    ? fail({ _tag: "UnknownParameter" })
    : succeed(reading);

/** Reads the values of a route from every spelling that means the same. */
export const parseRouteLenient = (
  route: AnyRoute,
  text: string,
): Result<LenientReading, UnreadableRoute> =>
  isText(text)
    ? pipe(refuseCharacters(text), flatMap(readParts(route)))
    : fail(notText());

/** Refuses a fragment and raw control characters, which no URL path has. */
const refuseCharacters = (text: string): Result<string, UnreadableRoute> => {
  const refuse = (pattern: RegExp, tag: "Fragment" | "ControlCharacter") =>
    pipe(
      text,
      refuseMatch(pattern, (index): UnreadableRoute => ({ _tag: tag, index })),
      flow(
        fromOption(() => text),
        flip,
      ),
    );
  return pipe(
    refuse(fragmentStart, "Fragment"),
    flatMap(() => refuse(asciiControl, "ControlCharacter")),
  );
};

/** Reads the path, and then the query after the first `?`. */
const readParts =
  (route: AnyRoute) =>
  (text: string): Result<LenientReading, UnreadableRoute> => {
    const end = text.search(pathEnd);
    const path = text.slice(0, end);
    const start = end + 1;
    const withQuery = (values: Values) =>
      pipe(
        readPairs(text.slice(start), start),
        flatMap(readQuery(routeParts(route).query)),
        map(rest => ({ path: values, ...rest })),
      );
    return pipe(readPath(route, path), flatMap(withQuery));
  };
