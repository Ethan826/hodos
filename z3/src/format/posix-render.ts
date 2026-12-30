import { renderWith } from "./render.ts";
import { textOf } from "../domain/segment.ts";
import { spelling } from "./posix-syntax.ts";

/**
 * Writes a POSIX path in its unique canonical spelling, with `/` between
 * names and after a directory, and `./` for the empty relative directory.
 * The rendered text must fit in a JavaScript string.
 */
export const render = /* @__PURE__ */ renderWith<"posix">(spelling, textOf);
