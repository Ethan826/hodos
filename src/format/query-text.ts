import { pipe } from "../domain/flow.ts";
import type { Result } from "../domain/result.ts";
import { fail, succeed } from "../domain/result.ts";
import { isSome } from "../domain/option.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";
import { decodeQuery, firstBrokenEscape } from "./query-encoding.ts";
import { emptyText } from "./render.ts";

/** One `name=text` of a query, decoded. */
export type Pair = readonly [name: string, text: string];

/**
 * Splits a query into its decoded pairs. `start` is where the query begins
 * in the whole URL, so that the index of a broken escape is of the whole.
 */
export const readPairs = (
  query: string,
  start: number,
): Result<ReadonlyArray<Pair>, UnreadableRoute> => {
  const place = firstBrokenEscape(query);
  return isSome(place)
    ? fail({ _tag: "InvalidEncoding", index: start + place.value })
    : succeed(query.split("&").filter(hasText).map(readPair));
};

const hasText = (piece: string): boolean => piece !== emptyText;

/** A piece with no `=` is a name with an empty text. */
const readPair = (piece: string): Pair => {
  const [name = emptyText, ...rest] = piece.split("=");
  return [decodeQuery(name), pipe(rest.join("="), decodeQuery)];
};

/**
 * Groups texts by name. The sort is stable, so repeats keep their order. The
 * time is in proportion to the query, apart from the sort.
 */
export const textsByName = (
  pairs: ReadonlyArray<Pair>,
): ((name: string) => ReadonlyArray<string>) => {
  const sorted = [...pairs].sort(byName);
  const places = sorted.map(([name], index) => [name, index] as const);
  const last = new Map(places);
  const first = new Map([...places].reverse());
  const textOf = ([, text]: Pair): string => text;
  return name =>
    sorted.slice(first.get(name) ?? 0, next(last.get(name))).map(textOf);
};

/** The place after the last one, or the start when there is none. */
const next = (place: number | undefined): number =>
  place === undefined ? 0 : place + 1;

const byName = ([left]: Pair, [right]: Pair): number =>
  Number(left > right) - Number(left < right);
