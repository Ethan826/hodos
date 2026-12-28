import type {
  Codec,
  ConversionParts,
  Presence,
  Shape,
} from "../domain/conversion.ts";
import { flow, pipe } from "../domain/flow.ts";
import { hasOnlyItems } from "../domain/holes.ts";
import type { NonEmpty } from "../domain/list.ts";
import { isList, isNonEmpty, itemsOf } from "../domain/list.ts";
import type { Option } from "../domain/option.ts";
import { isSome } from "../domain/option.ts";
import { makePath } from "../domain/path.ts";
import type { PlainObject } from "../domain/plain-object.ts";
import type { Result } from "../domain/result.ts";
import {
  all,
  fail,
  flatMap,
  fromOption,
  map,
  mapError,
  succeed,
  validateAll,
} from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { checkRoute, isParameter, routeParts } from "../domain/route.ts";
import type { PathPiece, QueryParameter } from "../domain/route-pieces.ts";
import { nameOf } from "../domain/route-pieces.ts";
import type { Segment } from "../domain/segment.ts";
import { singleRoot } from "../domain/start.ts";
import { segment } from "../domain/url.ts";
import { writeValue } from "./conversion-text.ts";
import type {
  UnwritableParameter,
  UnwritableRoute,
} from "./invalid-route-values.ts";
import { encodeQuery } from "./query-encoding.ts";
import { emptyText } from "./render.ts";
import { admitHalf, admitValues, valueAt } from "./route-values.ts";
import { render } from "./url-render.ts";

/** What a value should have been if there was none. */
const anyValue = "a value";

/** An empty list writes `tag=`, distinct from an omitted optional list. */
const emptyList: ReadonlyArray<string> = [emptyText];

/** An absent optional parameter contributes no query values. */
const omitted: ReadonlyArray<string> = [];

/**
 * Writes a URL such as `/users/7?page=2&tag=a` from its path and query values.
 * Query pairs follow description order, and an omitted optional value writes
 * no pair. Every supplied property must be declared, so a misspelling cannot
 * disappear. Values belong in plain objects such as `{ page: 2 }`.
 */
export const renderRoute = (
  route: AnyRoute,
  values: unknown,
): Result<string, UnwritableRoute> => {
  const write = (checked: AnyRoute) =>
    pipe(admitValues(values), flatMap(writeHalves(checked)));
  return pipe(checkRoute(route), flatMap(write));
};

/** Checks the path and query objects before calling any conversion. */
const writeHalves =
  (route: AnyRoute) =>
  (halves: PlainObject): Result<string, UnwritableRoute> => {
    const { path, query } = routeParts(route);
    const admitQuery = admitHalf("query", query.map(nameOf));
    const checkQuery = (pathValues: PlainObject) =>
      pipe(halves, admitQuery, flatMap(writeCheckedHalves(route, pathValues)));
    return pipe(
      halves,
      admitHalf("path", path.filter(isParameter).map(nameOf)),
      flatMap(checkQuery),
    );
  };

/** Writes the checked path first, then appends the checked query. */
const writeCheckedHalves =
  (route: AnyRoute, pathValues: PlainObject) =>
  (queryValues: PlainObject): Result<string, UnwritableRoute> => {
    const { path, query } = routeParts(route);
    const appendQuery = (written: string) => {
      const append = (text: string) => written + text;
      return pipe(queryValues, writeQuery(query), map(append));
    };
    return pipe(
      all(path.map(writePiece(pathValues))),
      map(writePath(route)),
      flatMap(appendQuery),
    );
  };

/** The path `/` is a directory with no names, whatever the route says. */
const writePath =
  (route: AnyRoute) =>
  (segments: ReadonlyArray<Segment<"url">>): string => {
    const { path, hasTrailingSlash } = routeParts(route);
    const isOpen = isNonEmpty(path) && !hasTrailingSlash;
    const endpoint = isOpen ? "noTrailingSlash" : "trailingSlash";
    return render(makePath({ start: singleRoot("url"), endpoint, segments }));
  };

/** Gives the fixed name, or writes the parameter's value as a name. */
const writePiece =
  (values: PlainObject) =>
  (piece: PathPiece): Result<Segment<"url">, UnwritableRoute> => {
    if (!isParameter(piece)) return succeed(piece.fixed);
    const { name, codec } = piece;
    const unwritable = (expected: string): UnwritableRoute => ({
      _tag: "InvalidPathValue",
      name,
      expected,
    });
    const missing = () => anyValue;
    return pipe(
      valueAt(values, name),
      fromOption(missing),
      flatMap(writeValue(codec)),
      mapError(unwritable),
      flatMap(admitName(name)),
    );
  };

const admitName = (name: string) =>
  flow(
    segment,
    mapError((reason): UnwritableRoute => ({
      _tag: "InvalidPathValue",
      name,
      reason,
    })),
  );

/** Writes every parameter in the order of the route, with its `?`. */
const writeQuery =
  (query: ReadonlyArray<QueryParameter>) =>
  (values: PlainObject): Result<string, UnwritableRoute> => {
    const refuse = (
      failures: NonEmpty<UnwritableParameter>,
    ): UnwritableRoute => ({ _tag: "InvalidQuery", failures });
    return pipe(
      validateAll(query.map(writeParameter(values))),
      mapError(refuse),
      map(joinPairs),
    );
  };

const joinPairs = (pairs: ReadonlyArray<ReadonlyArray<string>>): string => {
  const text = pairs.flat().join("&");
  return isEmpty(text) ? emptyText : "?" + text;
};

/** The `name=text` pairs of one parameter. */
const writeParameter =
  (values: PlainObject) =>
  ({
    name,
    conversion,
  }: QueryParameter): Result<ReadonlyArray<string>, UnwritableParameter> => {
    const pairOf = (text: string) =>
      encodeQuery(name) + "=" + encodeQuery(text);
    const toPairs = (texts: ReadonlyArray<string>) => texts.map(pairOf);
    return pipe(
      writeTexts(name, conversion, valueAt(values, name)),
      map(toPairs),
    );
  };

const writeTexts = (
  name: string,
  { codec, shape, presence }: ConversionParts<Shape, Presence>,
  value: Option<unknown>,
): Result<ReadonlyArray<string>, UnwritableParameter> => {
  const unwritable = (expected: string): UnwritableParameter => ({
    _tag: "UnwritableValue",
    name,
    expected,
  });
  const toList = (text: string) => [text];
  const writeSingle = (found: unknown) =>
    pipe(found, writeValue(codec), mapError(unwritable), map(toList));
  const write = shape === "single" ? writeSingle : writeList(name, codec);
  const missing = (): UnwritableParameter => ({ _tag: "MissingValue", name });
  return presence === "optional" && !isSome(value)
    ? succeed(omitted)
    : pipe(value, fromOption(missing), flatMap(write));
};

/**
 * Writes each item, or gives the fault of the first bad one. A list with a
 * hole or a named property is refused before it is walked. The longest
 * array has 4,294,967,295 places, and a walk over so many holes would use up
 * the memory of the program.
 */
const writeList =
  (name: string, codec: Codec) =>
  (value: unknown): Result<ReadonlyArray<string>, UnwritableParameter> => {
    if (!isList(value) || !hasOnlyItems(value))
      return fail({ _tag: "UnwritableValue", name, expected: "a list" });
    const writeItem = (item: unknown, position: number) =>
      pipe(
        item,
        writeValue(codec),
        mapError(unwritableItem(name, position)),
        flatMap(refuseEmpty(name, position)),
      );
    const orEmptyList = (texts: ReadonlyArray<string>) =>
      isNonEmpty(texts) ? texts : emptyList;
    return pipe(all(itemsOf(value).map(writeItem)), map(orEmptyList));
  };

const unwritableItem =
  (name: string, position: number) =>
  (expected: string): UnwritableParameter => ({
    _tag: "UnwritableValue",
    name,
    position,
    expected,
  });

/** An empty item would read back as an empty list. */
const refuseEmpty =
  (name: string, position: number) =>
  (text: string): Result<string, UnwritableParameter> =>
    isEmpty(text) ? fail({ _tag: "EmptyItem", name, position }) : succeed(text);

const isEmpty = (text: string): boolean => text === emptyText;
