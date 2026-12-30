import { Effect, flow, pipe } from "effect";
import type { Result } from "effect";
import { segment } from "../../domain/native.ts";
import type { AnyPath } from "../../domain/path.ts";
import type { Anchor, Endpoint } from "../../domain/target.ts";
import type { NativePaths } from "./native.ts";
import { Paths } from "./paths.ts";
import {
  pathFromStringWith,
  segmentFromStringIn,
  toSchemaEffect,
} from "./schema.ts";

/** Asks the supplied Paths for a result, with a refusal as an issue. */
const askPaths = <A, F extends object>(
  ask: (paths: NativePaths) => Result.Result<A, F>,
) => pipe(Paths, Effect.flatMap(flow(ask, toSchemaEffect)));

/** Reads a text with the strict reader of the supplied `Paths`. */
const readText =
  <A extends Anchor, E extends Endpoint<"native">>(anchor: A, endpoint: E) =>
  (text: string) =>
    askPaths(({ parse }) => parse(anchor, endpoint, text));

/** Writes a path with the writer of the supplied `Paths`. */
const writePath = (path: AnyPath<"native">) =>
  askPaths(({ render }) => render(path));

/**
 * Builds a schema for a native path. The anchor selects an absolute or
 * relative path. The endpoint selects a directory or file.
 *
 * Decoding asks for the service `Paths` and reads the text with its strict
 * `parse`. The same schema therefore reads `/srv/data/` when the program
 * supplies `Paths.layerPosix`, and `C:\data\` when it supplies
 * `Paths.layerWin32`. On both systems the names follow the Windows rules, so a
 * path with a name such as `NUL` or `a:b` is refused. Other spellings that
 * `parseLenient` accepts, such as `/srv/data` for a directory, are refused too.
 *
 * Encoding checks the path's target, anchor and endpoint, then uses
 * the supplied service's `render` to write canonical text. This
 * fails with `InvalidRoot` for an absolute root of the other system.
 *
 * Failures from `parse` and `render` report their fields. The built-in
 * services include only `.` and `..` as refused names in those fields.
 * Both schema directions require `Paths` in the Effect environment.
 */
export const PathFromString = /* @__PURE__ */ pathFromStringWith({
  target: "native",
  decode: readText,
  encode: writePath,
});

/**
 * Decodes one native name and encodes its exact original text. Both systems
 * use the same Windows name rules, so this schema needs no service.
 *
 * It refuses empty text, `.`, `..`, unpaired UTF-16 surrogates,
 * `< > : " / \ | ? *`, and U+0000 to U+001F. The controls U+007F to
 * U+009F pass. A dot or space may start a name, as in `.temp` or ` temp`,
 * but may not end it.
 *
 * It refuses `CON`, `PRN`, `AUX`, `NUL`, `CONIN$`, `CONOUT$`, and
 * `COM` or `LPT` followed by 1–9 or superscript 1, 2 or 3. These rules
 * apply in any letter case and before a dot, even with intervening spaces
 * as in `NUL .txt`. `COM0`, `COM10` and `NULL` pass. A refusal reports
 * its fields.
 *
 * A valid name gives no protection against symbolic links or file systems
 * that ignore letter case or Unicode form.
 */
export const SegmentFromString = /* @__PURE__ */ segmentFromStringIn(
  "native",
  segment,
);
