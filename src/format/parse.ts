import type { InvalidPath } from "../domain/invalid-path.ts"
import {
  invalidName, wrongAnchor, wrongEndpoint,
} from "../domain/invalid-path.ts"
import { fromNullishOr, liftPredicate } from "../domain/option.ts"
import type { Path } from "../domain/path.ts"
import { makePath } from "../domain/path.ts"
import type { Result } from "../domain/result.ts"
import {
  filterOrFail, flatMap, fromOption, map, mapError,
} from "../domain/result.ts"
import type { Start } from "../domain/start.ts"
import { startAnchor } from "../domain/start.ts"
import type { InvalidSegment } from "../domain/invalid-segment.ts"
import type { Segment } from "../domain/segment.ts"
import { admitAll } from "../domain/segments.ts"
import type { Anchor, Endpoint, NativeTarget } from "../domain/target.ts"
import type { Spelling } from "./render.ts"
import { emptyNames } from "./render.ts"

/** A text divided into an admitted start and the remaining names. */
export interface Located<T extends NativeTarget, A extends Anchor = Anchor> {
  readonly start: Start<T, A>
  readonly rest: string
}

/** One target's text grammar and name admission policy. */
export interface Grammar<T extends NativeTarget> {
  readonly spelling: Spelling
  readonly segment: (text: string) => Result<Segment<T>, InvalidSegment<T>>
  readonly locate: (text: string) => Result<Located<T>, InvalidPath<T>>
}

/** A reader preserves the requested anchor and endpoint in its type. */
export type Reader<T extends NativeTarget> = <
  A extends Anchor, E extends Endpoint<T>,
>(
  anchor: A, endpoint: E, text: string,
) => Result<Path<T, A, E>, InvalidPath<T>>

/** Counts from the end of a split name sequence. */
const last = -1

/** Makes a strict native reader, in the order of ruling 11. */
export const parseWith =
  <T extends NativeTarget>(grammar: Grammar<T>): Reader<T> =>
  (anchor, endpoint, text) => {
    const checkAnchor = requireAnchor<T, typeof anchor>(anchor)
    const checkEndpoint = requireEndpoint<T, typeof anchor>(
      grammar.spelling, endpoint, text,
    )
    const names = admitNames<T, typeof anchor, typeof endpoint>(
      grammar, endpoint, text,
    )
    const started = flatMap(checkAnchor)(grammar.locate(text))
    const ended = checkEndpoint(started)
    return flatMap(names)(ended)
  }

/** Reads a required regex capture, without a fallback spelling. */
export const capture = <T extends NativeTarget>(
  match: RegExpExecArray, position: number, failure: () => InvalidPath<T>,
): Result<string, InvalidPath<T>> =>
  fromOption(failure)(fromNullishOr(match[position]))

/** Refines the sealed location to the requested anchor. */
const requireAnchor = <T extends NativeTarget, A extends Anchor>(anchor: A) =>
  (located: Located<T>): Result<Located<T, A>, InvalidPath<T>> => {
    const startsRight = (value: Located<T>): value is Located<T, A> =>
      startAnchor(value.start) === anchor
    const fault = (): InvalidPath<T> => wrongAnchor(anchor)
    return fromOption(fault)(liftPredicate(startsRight)(located))
  }

/** Checks the endpoint after the root and before any names. */
const requireEndpoint = <T extends NativeTarget, A extends Anchor>(
  spelling: Spelling, endpoint: Endpoint<T>, text: string,
) => {
  const endsRight = () => endpointIn(spelling, text) === endpoint
  const fault = () => wrongEndpoint<T>(endpoint)
  return filterOrFail<Located<T, A>, InvalidPath<T>>(endsRight, fault)
}

/** Checks the names after the root and makes the path. */
const admitNames = <
  T extends NativeTarget, A extends Anchor, E extends Endpoint<T>,
>(
  grammar: Grammar<T>, endpoint: E, text: string,
) => ({ start, rest }: Located<T, A>):
  Result<Path<T, A, E>, InvalidPath<T>> => {
    const make = (segments: ReadonlyArray<Segment<T>>) =>
      makePath({ start, endpoint, segments })
    const admitted = admitAll(grammar.segment)(
      textsIn(grammar.spelling, text, rest),
    )
    return map(make)(mapError(invalidName<T>)(admitted))
  }

/** A final separator states directory intent. */
const endpointIn = (
  { separator }: Spelling, text: string,
): Endpoint<NativeTarget> => text.endsWith(separator) ? "dir" : "file"

/** Removes just the final directory separator before admitting names. */
const textsIn = (
  { separator, emptyDirectory }: Spelling, text: string, rest: string,
): ReadonlyArray<string> => {
  const words = rest.split(separator)
  const inShape = text.endsWith(separator) ? words.slice(0, last) : words
  return text === emptyDirectory ? emptyNames : inShape
}
