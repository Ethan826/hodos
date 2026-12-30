import type { Expected } from "./expected-word.ts";
import type { InvalidPath } from "./invalid-path.ts";
import { flow, pipe } from "../domain/flow.ts";
import { invalidTextAt } from "../domain/invalid-text.ts";
import { invalidName, wrongAnchor, wrongEndpoint } from "./invalid-path.ts";
import { fromNullishOr, liftPredicate } from "../domain/option.ts";
import type { Path } from "../domain/path.ts";
import { makePath } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import {
  all,
  fail,
  filterOrFail,
  flatMap,
  fromOption,
  map,
  mapError,
} from "../domain/result.ts";
import type { Start } from "../domain/start.ts";
import { startAnchor } from "../domain/start.ts";
import type { InvalidSegment } from "../domain/invalid-segment.ts";
import type { Segment } from "../domain/segment.ts";
import type { Anchor, Endpoint, Target } from "../domain/target.ts";
import { isText, notText } from "../domain/text.ts";
import type { Spelling } from "./render.ts";
import { emptyNames } from "./render.ts";

/** A text divided into an admitted start and the remaining names. */
export interface Located<T extends Target, A extends Anchor = Anchor> {
  readonly start: Start<T, A>;
  readonly rest: string;
}

/** One target's text grammar and name admission policy. */
export interface Grammar<T extends Target> {
  readonly spelling: Spelling<T>;
  readonly expectedEnd: (word: Endpoint<T>) => Expected<Endpoint<T>>;
  readonly readName: NameReader<T>;
  readonly locate: (text: string) => Result<Located<T>, InvalidPath<T>>;
}

/** A reader preserves the requested anchor and endpoint in its type. */
export type Reader<T extends Target> = <
  A extends Anchor,
  E extends Endpoint<T>,
>(
  anchor: A,
  endpoint: E,
  text: string,
) => Result<Path<T, A, E>, InvalidPath<T>>;

/** Reads one name at its position after splitting the path. */
export type NameReader<T extends Target> = (
  text: string,
  position: number,
) => Result<Segment<T>, InvalidPath<T>>;

/** Changes a text to its strict spelling for the requested endpoint. */
export type Respell<T extends Target> = (
  endpoint: Endpoint<T>,
) => (text: string) => string;

/** Counts from the end of a split name sequence. */
const last = -1;

/** Refuses an input that is not text before the reader sees it. */
export const readText =
  <T extends Target>(read: Reader<T>): Reader<T> =>
  (anchor, endpoint, text) =>
    isText(text) ? read(anchor, endpoint, text) : fail(notText());

/** Checks that the input is text before respelling it for the strict reader. */
export const lenientWith = <T extends Target>(
  parse: Reader<T>,
  respell: Respell<T>,
): Reader<T> => {
  const readRespelled: Reader<T> = (anchor, endpoint, text) =>
    parse(anchor, endpoint, pipe(text, respell(endpoint)));
  return readText(readRespelled);
};

/**
 * Checks that the input is text first, then checks the root, anchor,
 * endpoint and names in order.
 */
export const parseWith = <T extends Target>(grammar: Grammar<T>): Reader<T> =>
  readText(readGrammar(grammar));

/** Reads a required regex capture, without a fallback spelling. */
export const capture = <Fault>(
  match: RegExpExecArray,
  position: number,
  failure: () => Fault,
): Result<string, Fault> =>
  pipe(match[position], fromNullishOr, fromOption(failure));

/** Adds a name's position to a segment admission failure. */
export const admitNameWith =
  <T extends Target>(
    segment: (text: string) => Result<Segment<T>, InvalidSegment<T>>,
  ): NameReader<T> =>
  (text, position) =>
    pipe(
      text,
      segment,
      mapError(flow(invalidTextAt<T>(position), invalidName)),
    );

/**
 * Reads an already checked string. Checks the root, anchor, endpoint and
 * names in order. Readers that inspect the spelling first use `readText`
 * at their entry point.
 */
export const readGrammar =
  <T extends Target>(grammar: Grammar<T>): Reader<T> =>
  (anchor, endpoint, text) => {
    const checkAnchor = requireAnchor<T, typeof anchor>(anchor);
    const checkEndpoint = requireEndpoint<T, typeof anchor>(
      grammar,
      endpoint,
      text,
    );
    const names = admitNames<T, typeof anchor, typeof endpoint>(
      grammar,
      endpoint,
      text,
    );
    return pipe(
      text,
      grammar.locate,
      flatMap(checkAnchor),
      checkEndpoint,
      flatMap(names),
    );
  };

/** Refines the sealed location to the requested anchor. */
const requireAnchor =
  <T extends Target, A extends Anchor>(anchor: A) =>
  (located: Located<T>): Result<Located<T, A>, InvalidPath<T>> => {
    const startsRight = (value: Located<T>): value is Located<T, A> =>
      startAnchor(value.start) === anchor;
    const fault = (): InvalidPath<T> => wrongAnchor(anchor);
    return pipe(located, liftPredicate(startsRight), fromOption(fault));
  };

/** Checks the endpoint after the root and before any names. */
const requireEndpoint = <T extends Target, A extends Anchor>(
  { spelling, expectedEnd }: Grammar<T>,
  endpoint: Endpoint<T>,
  text: string,
) => {
  const endsRight = () => endpointIn(spelling, text) === endpoint;
  const fault = () => wrongEndpoint<T>(expectedEnd(endpoint));
  return filterOrFail<Located<T, A>, InvalidPath<T>>(endsRight, fault);
};

/** Checks the names after the root and makes the path. */
const admitNames =
  <T extends Target, A extends Anchor, E extends Endpoint<T>>(
    grammar: Grammar<T>,
    endpoint: E,
    text: string,
  ) =>
  ({ start, rest }: Located<T, A>): Result<Path<T, A, E>, InvalidPath<T>> => {
    const make = (segments: ReadonlyArray<Segment<T>>) =>
      makePath({ start, endpoint, segments });
    const pieces = textsIn(grammar.spelling, text, rest);
    return pipe(pieces.map(grammar.readName), all, map(make));
  };

/** A final separator states directory intent. */
const endpointIn = <T extends Target>(
  { separator, directory, file }: Spelling<T>,
  text: string,
): Endpoint<T> => (text.endsWith(separator) ? directory : file);

/** Removes just the final directory separator before admitting names. */
const textsIn = <T extends Target>(
  { separator, emptyDirectory }: Spelling<T>,
  text: string,
  rest: string,
): ReadonlyArray<string> => {
  const words = rest.split(separator);
  const inShape = text.endsWith(separator) ? words.slice(0, last) : words;
  return text === emptyDirectory ? emptyNames : inShape;
};
