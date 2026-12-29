import { flow } from "../domain/flow.ts";
import { textOf } from "../domain/segment.ts";
import { renderWith } from "./render.ts";
import { spelling } from "./url-syntax.ts";

/**
 * Writes the unique URL pathname spelling, encoding each name once
 * (`é` becomes `%C3%A9`). Slash separates the names. The trailing slash
 * appears exactly when the path has the `trailingSlash` endpoint.
 * The empty relative path is `./` and the root is `/`.
 * The rendered text must fit in a JavaScript string.
 */
export const render = /* @__PURE__ */ renderWith<"url">(
  spelling,
  /* @__PURE__ */ flow(textOf<"url">, encodeURIComponent),
);
