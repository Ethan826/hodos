import { pipe } from "../domain/flow.ts";
import type { Result } from "../domain/result.ts";
import { refuseFault } from "../domain/result.ts";
import { map } from "../domain/option.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";
import { decodeQuery, firstBrokenEscape } from "./query-encoding.ts";
import { emptyText, isEmptyText } from "./render.ts";

/** One `name=text` of a query, decoded. */
export type Pair = readonly [name: string, text: string];

const noTexts: ReadonlyArray<string> = [];

/**
 * Reads the part after `?` as pairs separated by `&`. It skips empty
 * pieces, as in `a=1&&b=2`, and splits each pair before decoding so that
 * `q=a%26b` gives the value `a&b`. `start` is the index just after `?` in
 * the full URL. It counts UTF-16 units, so an emoji like `😀` counts as two.
 */
export const readPairs = (
  query: string,
  start: number,
): Result<ReadonlyArray<Pair>, UnreadableRoute> => {
  const toPairs = () => pairsOf(query);
  return pipe(
    firstBrokenEscape(query),
    map(brokenAt(start)),
    refuseFault(toPairs),
  );
};

/**
 * Groups equal decoded names beside each other. Equal names keep their
 * input order, so `tag=b&x=1&tag=a` gives `["b", "a"]` for `tag`.
 * The two maps record where each group starts and ends. A lookup for `tag`
 * then visits only its own values, even when there are many other names.
 */
export const textsByName = (
  pairs: ReadonlyArray<Pair>,
): ((name: string) => ReadonlyArray<string>) => {
  const sorted = [...pairs].sort(byName);
  const placeOf = ([name]: Pair, index: number): readonly [string, number] => [
    name,
    index,
  ];
  const places = sorted.map(placeOf);
  const last = new Map(places);
  const first = new Map([...places].reverse());
  return name => {
    const begin = first.get(name);
    const end = last.get(name);
    if (begin === undefined || end === undefined) return noTexts;
    return sorted.slice(begin, end + 1).map(textOf);
  };
};

const brokenAt =
  (start: number) =>
  (position: number): UnreadableRoute => ({
    _tag: "InvalidEncoding",
    index: start + position,
  });

const pairsOf = (query: string) =>
  query.split("&").filter(hasText).map(readPair);

const hasText = (piece: string): boolean => !isEmptyText(piece);

/**
 * The first `=` divides a name and value, so `q=a=b` has the value `a=b`.
 * A piece with no `=`, such as `q`, has an empty value.
 */
const readPair = (piece: string): Pair => {
  const [name = emptyText, ...rest] = piece.split("=");
  return [decodeQuery(name), pipe(rest.join("="), decodeQuery)];
};

const textOf = ([, text]: Pair): string => text;

const byName = ([left]: Pair, [right]: Pair): number =>
  Number(left > right) - Number(left < right);
