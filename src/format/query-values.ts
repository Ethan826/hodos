import type {
  Codec,
  ConversionParts,
  Presence,
  Shape,
} from "../domain/conversion.ts";
import { flow, pipe } from "../domain/flow.ts";
import type { NonEmpty } from "../domain/list.ts";
import { isNonEmpty, isSingleton } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import {
  all,
  fail,
  map,
  mapError,
  succeed,
  validateAll,
} from "../domain/result.ts";
import type { QueryParameter } from "../domain/route-pieces.ts";
import { nameOf } from "../domain/route-pieces.ts";
import type {
  UnreadableParameter,
  UnreadableRoute,
} from "./invalid-route-values.ts";
import type { Pair } from "./query-text.ts";
import { textsByName } from "./query-text.ts";
import { emptyText, isEmptyText } from "./render.ts";
import type { Entry, Values } from "./route-entries.ts";
import { toEntry, toValues } from "./route-entries.ts";

/** What a query says: the declared values, and every other parameter. */
export interface QueryReading {
  readonly query: Values;
  readonly unknown: ReadonlyArray<Pair>;
}

const noEntries: ReadonlyArray<Entry> = [];

/** Copies what a conversion expected, with the position for a list item. */
export const expectationOf = (fault: {
  readonly expected: string;
  readonly position?: number;
}) =>
  "position" in fault
    ? { position: fault.position, expected: fault.expected }
    : { expected: fault.expected };

/**
 * Reads declared parameters in route order and collects one fault per
 * parameter. Pairs the route does not declare stay in URL order, including
 * any repeated names.
 */
export const readQuery =
  (query: ReadonlyArray<QueryParameter>) =>
  (pairs: ReadonlyArray<Pair>): Result<QueryReading, UnreadableRoute> => {
    const declared = new Set(query.map(nameOf));
    const isUnknown = ([name]: Pair) => !declared.has(name);
    const textsOf = textsByName(pairs);
    const read = ({ name, conversion }: QueryParameter) =>
      readTexts(name, conversion, textsOf(name));
    const refuse = (
      failures: NonEmpty<UnreadableParameter>,
    ): UnreadableRoute => ({ _tag: "InvalidQuery", failures });
    const toReading = (entries: ReadonlyArray<ReadonlyArray<Entry>>) => ({
      query: toValues(entries.flat()),
      unknown: pairs.filter(isUnknown),
    });
    return pipe(validateAll(query.map(read)), mapError(refuse), map(toReading));
  };

/**
 * One parameter's entry, or none if it is optional and not there. A required
 * list that is not there is empty. The HTML Standard omits unchecked
 * checkboxes when building form data, so a group with no checked box sends
 * no name. The exact reader still refuses that URL, since Hodos writes the
 * empty list as `tag=`.
 * @see https://html.spec.whatwg.org/#constructing-form-data-set
 */
const readTexts = (
  name: string,
  { codec, shape, presence }: ConversionParts<Shape, Presence>,
  texts: ReadonlyArray<string>,
): Result<ReadonlyArray<Entry>, UnreadableParameter> => {
  const read = shape === "single" ? readSingle : readList;
  if (hasTexts(texts))
    return pipe(read(name, texts, codec), map(flow(toEntry(name), toList)));
  if (presence === "optional") return succeed(noEntries);
  return shape === "list"
    ? succeed([[name, []]])
    : fail({ _tag: "MissingParameter", name });
};

/**
 * A single parameter takes exactly one occurrence. For example, `a=1&a=1`
 * is refused even though the occurrences agree. The caller has already
 * checked that there is at least one text.
 */
const readSingle = (
  name: string,
  [first, ...others]: NonEmpty<string>,
  { read }: Codec,
): Result<unknown, UnreadableParameter> => {
  const invalid = (expected: string): UnreadableParameter => ({
    _tag: "InvalidValue",
    name,
    expected,
  });
  return !isNonEmpty(others)
    ? pipe(read(first), mapError(invalid))
    : fail({ _tag: "RepeatedParameter", name });
};

/**
 * Reads each item, or gives the fault of the first bad one. `tag=` alone is
 * the empty list, so no item can be an empty text.
 */
const readList = (
  name: string,
  texts: NonEmpty<string>,
  { read }: Codec,
): Result<unknown, UnreadableParameter> => {
  if (isEmptyList(texts)) return succeed([]);
  const readItem = (text: string, position: number) =>
    isEmptyText(text)
      ? fail<UnreadableParameter>({ _tag: "EmptyItem", name, position })
      : pipe(read(text), mapError(invalidItem(name, position)));
  return all(texts.map(readItem));
};

/** One occurrence with an empty value represents the empty list. */
const isEmptyList = (texts: NonEmpty<string>): boolean =>
  isSingleton(texts) && texts.includes(emptyText);

const hasTexts = (texts: ReadonlyArray<string>): texts is NonEmpty<string> =>
  isNonEmpty(texts);

const toList = (entry: Entry): ReadonlyArray<Entry> => [entry];

const invalidItem =
  (name: string, position: number) =>
  (expected: string): UnreadableParameter => ({
    _tag: "InvalidValue",
    name,
    position,
    expected,
  });
