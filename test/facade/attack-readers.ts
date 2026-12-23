import assert from "node:assert/strict"
import type {
  Anchor, AnyPath, Constructors, Endpoint, InvalidPath, InvalidSegment, Result,
  Target,
} from "../../src/facade/index.ts"
import * as hodos from "../../src/facade/index.ts"
import { Result as Attempt } from "effect"
import { textsOf } from "../domain/fixtures.ts"

/** What a function made of a text, without the library's own wrapping. */
export type Outcome = { readonly refused: object } | {
  readonly names: ReadonlyArray<string>
  readonly written: string
} | { readonly threw: string }

/**
 * The outcome of a call. No reader may throw, so a throw is an outcome that
 * no row expects. The failure then names the attack that caused it.
 */
const outcomeOf = (call: () => Outcome): Outcome => {
  const attempt = Attempt.try(call)
  return "success" in attempt
    ? attempt.success : { threw: String(attempt.failure) }
}

/** One public function and what it made of one text. */
export interface Reading {
  readonly reader: string
  readonly outcome: Outcome
}

/** Reads the text of a path that should have this start and this end. */
type PathReader<T extends Target> = (
  anchor: Anchor, endpoint: Endpoint<T>, text: string,
) => Result<AnyPath<T>, InvalidPath<T>>

/** The functions of a target that read or write text. */
interface Library<T extends Target> extends Constructors<T> {
  readonly parse: PathReader<T>
  readonly parseLenient: PathReader<T>
  readonly render: (path: AnyPath<T>) => string
}

/** The position at which `directoryFrom` meets the name of an attack. */
const second = 1

/** An ordinary name in front of the name of an attack. */
const before = "a"

/** Runs both name functions of one target. */
const nameReadingsOf = <T extends Target>(
  target: T, library: Library<T>,
) => (text: string): ReadonlyArray<Reading> => {
  const single = (): Outcome => {
    const result = library.segment(text)
    return "success" in result
      ? writtenFile(library, result.success) : { refused: result.failure }
  }
  const listed = (): Outcome => {
    const result = library.directoryFrom([before, text])
    return "success" in result
      ? lastName(library, result.success)
      : { refused: reasonAt(second, result.failure) }
  }
  return [
    { reader: `${target}.segment`, outcome: outcomeOf(single) },
    { reader: `${target}.directoryFrom`, outcome: outcomeOf(listed) },
  ]
}

/** The name alone, as a relative file. */
const writtenFile = <T extends Target>(
  library: Library<T>, name: hodos.Segment<T>,
): Outcome => {
  const path = library.file(name)
  return { names: textsOf(path), written: library.render(path) }
}

/** The second name of a directory, and its spelling without its slashes. */
const lastName = <T extends Target>(
  library: Library<T>, path: AnyPath<T>,
): Outcome => {
  const [first, ...names] = textsOf(path)
  assert.equal(first, before)
  const written = library.render(path)
  return { names, written: written.slice(before.length + 1, -1) }
}

/** The reason alone, after checking the position it was found at. */
const reasonAt = <T extends Target>(
  position: number,
  failure: { readonly position: number, readonly reason: InvalidSegment<T> },
) => {
  assert.equal(failure.position, position)
  return failure.reason
}

/** Runs both path readers of one target. */
const pathReadingsOf = <T extends Target>(
  target: T, library: Library<T>,
) => (
  anchor: Anchor, endpoint: Endpoint<T>, text: string,
): Readonly<Record<"strict" | "lenient", Reading>> => {
  const readBy = (read: PathReader<T>) => (): Outcome => {
    const reading = read(anchor, endpoint, text)
    return "success" in reading ? {
      names: textsOf(reading.success),
      written: library.render(reading.success),
    } : { refused: reading.failure }
  }
  return {
    strict: { reader: `${target}.parse`,
      outcome: outcomeOf(readBy(library.parse)) },
    lenient: { reader: `${target}.parseLenient`,
      outcome: outcomeOf(readBy(library.parseLenient)) },
  }
}

/** The outcomes of both POSIX name constructors. */
export const readPosixName = nameReadingsOf("posix", hodos.posix)

/** The outcomes of both Windows name constructors. */
export const readWin32Name = nameReadingsOf("win32", hodos.win32)

/** The outcomes of both URL name constructors. */
export const readUrlName = nameReadingsOf("url", hodos.url)

/** The outcomes of both POSIX path readers. */
export const readPosixPath = pathReadingsOf("posix", hodos.posix)

/** The outcomes of both Windows path readers. */
export const readWin32Path = pathReadingsOf("win32", hodos.win32)

/** The outcomes of both URL path readers. */
export const readUrlPath = pathReadingsOf("url", hodos.url)

/** Makes a share root from its two names. */
export const readShare = (server: string, share: string): Reading => {
  const make = (): Outcome => {
    const made = hodos.win32.share(server, share)
    return "success" in made ? {
      names: textsOf(made.success), written: hodos.win32.render(made.success),
    } : { refused: made.failure }
  }
  return { reader: "win32.share", outcome: outcomeOf(make) }
}

/** The kind of text a public function reads, if it reads any. */
type Role = "name" | "path" | "share" | "no text"

/** What each function of a target does with text. */
type Roles<Module> = Readonly<Record<keyof Module, Role>>

/** What every target has: two readers of names and two of paths. */
const common = {
  segment: "name", directoryFrom: "name", parse: "path", parseLenient: "path",
  directory: "no text", empty: "no text", file: "no text", render: "no text",
} as const

/**
 * The kind of text of every public function. A function that is added to
 * the library must be added here, and one that reads text must also run in
 * one of the readers above. `drive` takes one of 26 letters by its type.
 */
export const roles: Readonly<{
  posix: Roles<typeof hodos.posix>
  win32: Roles<typeof hodos.win32>
  url: Roles<typeof hodos.url>
  top: Roles<Omit<typeof hodos, "posix" | "win32" | "url">>
}> = {
  posix: { ...common, root: "no text", fromWin32: "no text" },
  win32: { ...common, drive: "no text", share: "share", rootOf: "no text" },
  url: { ...common, root: "no text" },
  top: {
    anchorOf: "no text", endpointOf: "no text", equals: "no text",
    segmentsOf: "no text", targetOf: "no text", textOf: "no text",
    append: "no text",
  },
}

const { posix, win32, url, ...top } = hodos

/** The names that the library exports now, for comparison with `roles`. */
export const exported = {
  posix: Object.keys(posix), win32: Object.keys(win32),
  url: Object.keys(url), top: Object.keys(top),
}
