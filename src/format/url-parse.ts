import type { InvalidPath } from "./invalid-path.ts";
import { pipe } from "../domain/flow.ts";
import { invalidRoot } from "./invalid-path.ts";
import type { Result } from "../domain/result.ts";
import { fail, flatMap, succeed } from "../domain/result.ts";
import { relativeStart, singleRoot } from "../domain/start.ts";
import { segment } from "../domain/url.ts";
import { expectedUrlEnd } from "./expected-word.ts";
import type { Located, NameReader, Reader } from "./parse.ts";
import { admitNameWith, parseWith } from "./parse.ts";
import { decodeStrict } from "./url-encoding.ts";
import { spelling } from "./url-syntax.ts";

/** The first root fault or the URL start and its remaining text. */
type Location = Result<Located<"url">, InvalidPath<"url">>;

/**
 * Two leading slashes introduce a server in a URL (`//example.test/x`),
 * so the reader refuses this prefix.
 */
const reservedRoot = "//";

/** Reads one name only after its encoded spelling has been checked. */
export const readNameWith =
  (
    decode: (
      text: string,
      position: number,
    ) => Result<string, InvalidPath<"url">>,
  ): NameReader<"url"> =>
  (text, position) => {
    const admit = (decoded: string) => admitName(decoded, position);
    return pipe(decode(text, position), flatMap(admit));
  };

/**
 * Refuses a server prefix and recognizes an absolute or relative start.
 */
export const locate = (text: string): Location => {
  if (text.startsWith(reservedRoot)) return fail(invalidRoot());
  return text.startsWith(spelling.separator)
    ? locateAbsolute(text)
    : locateRelative(text);
};

/** Strips the single leading pathname separator. */
const locateAbsolute = (text: string): Location =>
  succeed({ start: singleRoot("url"), rest: text.slice(1) });

/** Retains all names of a relative pathname. */
const locateRelative = (text: string): Location =>
  succeed({ start: relativeStart("url"), rest: text });

/**
 * Checks decoded text against URL name rules and adds its position.
 */
const admitName = /* @__PURE__ */ admitNameWith(segment);

/**
 * Reads exactly the URL pathname `url.render` writes. The caller specifies
 * absolute or relative and the presence or absence of a trailing slash.
 *
 * Checks the root, the requested start and end, then each name in order.
 * Each name's UTF-8 is checked before decoding, then its rendered spelling
 * and decoded value are checked. Name positions count from zero.
 * Name indices count JavaScript string units (UTF-16) of the decoded name.
 */
export const parse: Reader<"url"> = /* @__PURE__ */ parseWith<"url">({
  spelling,
  expectedEnd: expectedUrlEnd,
  readName: /* @__PURE__ */ readNameWith(decodeStrict),
  locate,
});
