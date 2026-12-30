import { renderWith } from "./render.ts";
import { textOf } from "../domain/segment.ts";
import { spelling } from "./win32-syntax.ts";

/**
 * Writes a Windows path in its unique canonical spelling, preserving the
 * drive or share root and the case of every name. It uses backslashes
 * between names and after a directory, and `.\` for the empty relative
 * directory. The rendered text must fit in a JavaScript string.
 */
export const render = /* @__PURE__ */ renderWith<"win32">(spelling, textOf);
