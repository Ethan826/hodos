import { pipe } from "../domain/flow.ts";
import { isNonEmpty } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import {
  fail,
  filterOrFail,
  flatMap,
  flip,
  fromOption,
  liftPredicate,
  map,
  mapError,
} from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { checkRoute, routeParts } from "../domain/route.ts";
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

/** `#intro` in `/u#intro` is a fragment, which names a place in the page. */
const fragmentStart = /#/u;

/** Matches raw U+0000 through U+001F and U+007F across the path and query. */
const asciiControl = /(?=\p{ASCII})\p{Cc}/u;

/**
 * Reads the spelling that `renderRoute` writes. For example, a query value
 * containing a space must spell it `%20`. The reader checks for unknown
 * parameters and compares the input with a fresh rendering of its values.
 */
export const parseRoute = (
  route: AnyRoute,
  text: string,
): Result<ExactReading, UnreadableRoute> => {
  const otherSpelling = (): UnreadableRoute => ({ _tag: "OtherSpelling" });
  const isSame = (again: string) => again === text;
  const compare = ({ path, query }: LenientReading) => {
    const values = { path, query };
    const toValues = () => values;
    return pipe(
      renderRoute(route, values),
      mapError(otherSpelling),
      filterOrFail(isSame, otherSpelling),
      map(toValues),
    );
  };
  return pipe(
    parseRouteLenient(route, text),
    flatMap(refuseUnknown),
    flatMap(compare),
  );
};

/**
 * Reads a path and its query without requiring the writer's exact spelling.
 * For example, `/users/%61` and `/users/a` have the same second name.
 * An escape such as `%61` represents a byte with two hexadecimal digits.
 * Unrecognized query pairs are returned in input order, including repeats.
 */
export const parseRouteLenient = (
  route: AnyRoute,
  text: string,
): Result<LenientReading, UnreadableRoute> => {
  const read = (checked: AnyRoute): Result<LenientReading, UnreadableRoute> =>
    isText(text)
      ? pipe(refuseCharacters(text), flatMap(readParts(checked)))
      : fail(notText());
  return pipe(checkRoute(route), flatMap(read));
};

/** The exact reader accepts only the query names in the route. */
const refuseUnknown = (reading: LenientReading) =>
  pipe(reading, liftPredicate(hasOnlyDeclared, unknownParameter));

const hasOnlyDeclared = ({ unknown }: LenientReading) => !isNonEmpty(unknown);

const unknownParameter = (): UnreadableRoute => ({ _tag: "UnknownParameter" });

/**
 * Routes cover only the path and query. A raw `#` starts a fragment and
 * is checked first. Raw ASCII controls are refused before URL parsing
 * could discard a tab or newline. The escapes `%23` and `%09` can still
 * be read as query data.
 */
const refuseCharacters = (text: string): Result<string, UnreadableRoute> => {
  const refuseControl = () =>
    refuseCharacter(text, asciiControl, "ControlCharacter");
  return pipe(
    refuseCharacter(text, fragmentStart, "Fragment"),
    flatMap(refuseControl),
  );
};

const refuseCharacter = (
  text: string,
  pattern: RegExp,
  tag: "Fragment" | "ControlCharacter",
) => {
  const fault = (index: number): UnreadableRoute => ({ _tag: tag, index });
  const keep = () => text;
  return pipe(text, refuseMatch(pattern, fault), fromOption(keep), flip);
};

/** Reads the path, and then the query after the first `?`. */
const readParts =
  (route: AnyRoute) =>
  (text: string): Result<LenientReading, UnreadableRoute> => {
    const end = text.search(pathEnd);
    const path = text.slice(0, end);
    const start = end + 1;
    const withQuery = (values: Values) => {
      const toReading = (rest: QueryReading) => ({ path: values, ...rest });
      return pipe(
        readPairs(text.slice(start), start),
        flatMap(readQuery(routeParts(route).query)),
        map(toReading),
      );
    };
    return pipe(readPath(route, path), flatMap(withQuery));
  };
