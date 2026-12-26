import type { ConversionParts, Presence, Shape } from "../domain/conversion.ts";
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
import type { QueryParameter } from "../domain/route.ts";
import type {
  UnreadableParameter,
  UnreadableRoute,
} from "./invalid-route-values.ts";
import type { Pair } from "./query-text.ts";
import { textsByName } from "./query-text.ts";
import { emptyText } from "./render.ts";
import type { Entry, Values } from "./route-entries.ts";
import { toEntry, toValues } from "./route-entries.ts";

/** What a query says: the declared values, and every other parameter. */
export interface QueryReading {
  readonly query: Values;
  readonly unknown: ReadonlyArray<Pair>;
}

const toList = (entry: Entry): ReadonlyArray<Entry> => [entry];

/** Reads each declared parameter, and keeps the others as pairs. */
export const readQuery =
  (query: ReadonlyArray<QueryParameter>) =>
  (pairs: ReadonlyArray<Pair>): Result<QueryReading, UnreadableRoute> => {
    const declared = new Set(query.map(({ name }) => name));
    const isUnknown = ([name]: Pair) => !declared.has(name);
    const textsOf = textsByName(pairs);
    const read = ({ name, conversion }: QueryParameter) =>
      readTexts(name, conversion, textsOf(name));
    const refuse = (
      failures: NonEmpty<UnreadableParameter>,
    ): UnreadableRoute => ({ _tag: "InvalidQuery", failures });
    return pipe(
      validateAll(query.map(read)),
      mapError(refuse),
      map(entries => ({
        query: toValues(entries.flat()),
        unknown: pairs.filter(isUnknown),
      })),
    );
  };

/** One parameter's entry, or none if it is optional and not there. */
const readTexts = (
  name: string,
  { codec, shape, presence }: ConversionParts<Shape, Presence>,
  texts: ReadonlyArray<string>,
): Result<ReadonlyArray<Entry>, UnreadableParameter> => {
  const invalid = (expected: string): UnreadableParameter => ({
    _tag: "InvalidValue",
    name,
    expected,
  });
  const readOne = flow(codec.read, mapError(invalid));
  const read = shape === "single" ? readSingle : readList;
  if (isNonEmpty(texts))
    return pipe(read(name, texts, readOne), map(flow(toEntry(name), toList)));
  return presence === "optional"
    ? succeed([])
    : fail({ _tag: "MissingParameter", name });
};

type ReadOne = (text: string) => Result<unknown, UnreadableParameter>;

const readSingle = (
  name: string,
  [text = emptyText, ...others]: ReadonlyArray<string>,
  readOne: ReadOne,
): Result<unknown, UnreadableParameter> =>
  isNonEmpty(others)
    ? fail({ _tag: "RepeatedParameter", name })
    : readOne(text);

/** `tag=` alone is the empty list, so no item can be an empty text. */
const readList = (
  name: string,
  texts: ReadonlyArray<string>,
  readOne: ReadOne,
): Result<unknown, UnreadableParameter> => {
  const isEmpty = (text: string) => text === emptyText;
  if (isSingleton(texts) && texts.some(isEmpty)) return succeed([]);
  const readItem = (text: string) =>
    isEmpty(text)
      ? fail<UnreadableParameter>({ _tag: "EmptyItem", name })
      : readOne(text);
  return all(texts.map(readItem));
};
