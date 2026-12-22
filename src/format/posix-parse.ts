import { flow } from "../domain/flow.ts"
import * as Options from "../domain/option.ts"
import { names } from "../domain/posix-names.ts"
import { succeed } from "../domain/result.ts"
import type { RootShape } from "./locate.ts"
import { locateBy } from "./locate.ts"
import type { Located, Reader } from "./parse.ts"
import { parseWith } from "./parse.ts"
import { spelling } from "./posix-render.ts"

/**
 * An optional separator, then a text that does not start with another. POSIX
 * lets a system give two separators at the start its own meaning, so a text
 * that has them does not match.
 */
const rootThenRest = /^(\/?)(?!\/)([^]*)$/u

/** Finds the root `/`, or that there is none. */
const locatePosix: RootShape = (text) => {
  const located = ([, root = "", rest = ""]: RegExpExecArray): Located =>
    root === "" ? relative(rest) : { anchor: "abs", root: [""], rest }
  const found = Options.fromNullishOr(rootThenRest.exec(text))
  return Options.map(flow(located, succeed))(found)
}

/** A text with no root. */
const relative = (rest: string): Located => ({ anchor: "rel", root: [], rest })

/**
 * Reads the text of a path, exactly as `render` writes it. The caller says
 * where the path starts and how it ends, and gets a path of that type.
 */
export const parse: Reader<"posix"> = /* @__PURE__ */ parseWith({
  spelling,
  names,
  locate: /* @__PURE__ */ locateBy([locatePosix]),
})
