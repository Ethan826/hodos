import type { Reader } from "./parse.ts";
import { lenientWith, parseWith } from "./parse.ts";
import { emptyText } from "./render.ts";
import { decodeLenient } from "./url-encoding.ts";
import { locate, readNameWith } from "./url-parse.ts";
import { spelling } from "./url-syntax.ts";

/**
 * Matches one leading `./` followed by a character other than slash.
 * `./a` becomes `a`, `././` becomes `./`, and `.//a` stays as it is so the
 * reader can refuse its dot name. The empty relative spelling `./` stays.
 */
const urlLeadingDot = /^\.\/(?=[^/])/u;

/**
 * Reads the remaining spelling after removal of the optional prefix.
 */
const read = /* @__PURE__ */ parseWith<"url">({
  spelling,
  readName: /* @__PURE__ */ readNameWith(decodeLenient),
  locate,
});

/** Removes one leading `./`, for a directory and a file alike. */
const respell = () => (text: string) => text.replace(urlLeadingDot, emptyText);

/**
 * Reads a URL pathname with the requested start and end, accepting lowercase
 * or needless escapes, literal `$&+,;=:@` and one leading `./` before a
 * character other than slash.
 * It preserves all other slashes. Positions count names after the prefix is
 * dropped, and name indices count UTF-16 units of the decoded names.
 */
export const parseLenient: Reader<"url"> = /* @__PURE__ */ lenientWith(
  read,
  respell,
);
