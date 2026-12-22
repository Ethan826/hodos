import { flow } from "../domain/flow.ts"
import { invalidRoot } from "../domain/invalid-path.ts"
import * as Options from "../domain/option.ts"
import { map, mapError, succeed } from "../domain/result.ts"
import { names } from "../domain/win32-names.ts"
import { shareRoot } from "../domain/win32-roots.ts"
import type { RootShape } from "./locate.ts"
import { locateBy } from "./locate.ts"
import type { Located, Reader } from "./parse.ts"
import { parseWith } from "./parse.ts"
import { spelling } from "./win32-render.ts"

/** A drive and its separator, as in `C:\`. `C:` alone does not match. */
const driveThenRest = /^([A-Z]:)\\([^]*)$/u

/** A server and a share, each with its separator, as in `\\server\docs\`. */
const shareThenRest = /^\\\\([^\\]+)\\([^\\]+)\\([^]*)$/u

/** A text with neither a separator nor a drive at its start. */
const noRoot = /^(?!\\|[A-Za-z]:)[^]*$/u

/** Finds a drive. */
const locateDrive: RootShape = (text) => {
  const located = ([, drive = "", rest = ""]: RegExpExecArray): Located =>
    ({ anchor: "abs", root: [drive], rest })
  const found = Options.fromNullishOr(driveThenRest.exec(text))
  return Options.map(flow(located, succeed))(found)
}

/** Finds a share, and refuses one whose server or name is not valid. */
const locateShare: RootShape = (text) => {
  const locate = ([, server = "", share = "", rest = ""]: RegExpExecArray) => {
    const located = (root: ReadonlyArray<string>): Located =>
      ({ anchor: "abs", root, rest })
    return map(located)(mapError(invalidRoot)(shareRoot(server, share)))
  }
  const found = Options.fromNullishOr(shareThenRest.exec(text))
  return Options.map(locate)(found)
}

/** Finds that a text has no root. */
const locateNone: RootShape = (text) => {
  const located = ([rest]: RegExpExecArray): Located =>
    ({ anchor: "rel", root: [], rest })
  const found = Options.fromNullishOr(noRoot.exec(text))
  return Options.map(flow(located, succeed))(found)
}

/**
 * Reads the text of a path, exactly as `render` writes it. The caller says
 * where the path starts and how it ends, and gets a path of that type. It
 * refuses `C:docs` and `\docs`, which depend on the current directory or
 * drive, and `\\?\` paths.
 */
export const parse: Reader<"win32"> = /* @__PURE__ */ parseWith({
  spelling,
  names,
  locate: /* @__PURE__ */ locateBy([locateDrive, locateShare, locateNone]),
})
