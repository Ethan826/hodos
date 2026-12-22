import { flow } from "../domain/flow.ts"
import type { InvalidPath } from "../domain/invalid-path.ts"
import {
  invalidName,
  invalidRoot,
  wrongAnchor,
  wrongEndpoint,
} from "../domain/invalid-path.ts"
import type { Option } from "../domain/option.ts"
import * as Options from "../domain/option.ts"
import type { Path } from "../domain/path.ts"
import { makePath } from "../domain/path.ts"
import { segment } from "../domain/posix.ts"
import type { Result } from "../domain/result.ts"
import { flatMap, flip, fromOption, map, mapError } from "../domain/result.ts"
import type { Segment } from "../domain/segment.ts"
import { admitAll } from "../domain/segments.ts"
import type { Anchor, Endpoint } from "../domain/target.ts"
import {
  emptyDirectory, emptyNames, emptyText, separator,
} from "./posix-syntax.ts"

/** The target that this module reads. */
type Posix = "posix"

/** Looks for one reason why a text is not the expected kind of path. */
type Rule = (text: string) => Option<InvalidPath<Posix>>

/** The start that POSIX lets a system give its own meaning. */
type ReservedRoot = `//${string}`

/** The two separators of a `ReservedRoot`. */
const reservedRoot = "//"

/** The spellings of the two directories that have no names. */
const nameless: ReadonlyArray<string> = [separator, emptyDirectory]

/** The separators that say where a path starts and what it ends at. */
const outerSeparators = /^\/|\/$/gu

/**
 * Reads the text of a path, exactly as `render` writes it. The caller says
 * where the path starts and how it ends, and gets a path of that type.
 */
export const parse = <A extends Anchor, E extends Endpoint<Posix>>(
  anchor: A,
  endpoint: E,
  text: string,
): Result<Path<Posix, A, E>, InvalidPath<Posix>> => {
  const pathThrough = (segments: ReadonlyArray<Segment<Posix>>) =>
    makePath({ target: "posix", anchor, endpoint, segments })
  const names = flatMap(admitNames)(namesIn(anchor, endpoint)(text))
  return map(pathThrough)(names)
}

/** The texts between the separators, if the text has the expected shape. */
const namesIn =
  (anchor: Anchor, endpoint: Endpoint<Posix>) =>
  (text: string): Result<ReadonlyArray<string>, InvalidPath<Posix>> => {
    const names = () => split(text)
    const faultIn = (rule: Rule) => rule(text)
    const rules = [
      refuseReservedRoot,
      refuseOtherThan(anchor, anchorIn, wrongAnchor),
      refuseOtherThan(endpoint, endpointIn, wrongEndpoint<Posix>),
    ]
    return flip(fromOption(names)(Options.firstSomeOf(rules.map(faultIn))))
  }

/** Checks the names. A failure becomes a failure of the path. */
const admitNames = (
  texts: ReadonlyArray<string>,
): Result<ReadonlyArray<Segment<Posix>>, InvalidPath<Posix>> =>
  mapError(invalidName)(admitAll(segment)(texts))

/** Splits a text of an allowed shape into its names. */
const split = (text: string): ReadonlyArray<string> =>
  nameless.includes(text)
    ? emptyNames
    : text.replace(outerSeparators, emptyText).split(separator)

/** Refuses a text in which `read` finds something else than expected. */
const refuseOtherThan = <A>(
  expected: A,
  read: (text: string) => A,
  failure: (expected: A) => InvalidPath<Posix>,
): Rule => {
  const isOther = (found: A): found is A => found !== expected
  const fault = () => failure(expected)
  return flow(flow(read, Options.liftPredicate(isOther)), Options.map(fault))
}

/** Where a text says that its path starts. */
const anchorIn = (text: string): Anchor =>
  text.startsWith(separator) ? "abs" : "rel"

/** What a text says that its path ends at. */
const endpointIn = (text: string): Endpoint<Posix> =>
  text.endsWith(separator) ? "dir" : "file"

/** Whether a text starts with two separators. */
const hasReservedRoot = (text: string): text is ReservedRoot =>
  text.startsWith(reservedRoot)

/** Refuses two separators at the start. */
const refuseReservedRoot: Rule =
  /* @__PURE__ */ flow(
    /* @__PURE__ */ Options.liftPredicate(hasReservedRoot),
    /* @__PURE__ */ Options.map(invalidRoot),
  )
