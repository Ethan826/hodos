import { readExtension } from "../domain/extension.ts";
import { flow } from "../domain/flow.ts";
import { extensionFailure } from "../format/public-failure.ts";
import { toSafe } from "./safe-result.ts";
import { dataOrThrow } from "./throwing.ts";

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Reports an empty extension or the first forbidden character,
 * with its zero-based UTF-16 index. An input that is not text gives `NotText`.
 */
export const safeExtension = /* @__PURE__ */ flow(
  readExtension,
  /* @__PURE__ */ toSafe(extensionFailure),
);

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Throws a plain `Error` whose `cause` has code `NotText` for
 * a value other than a primitive string, `EmptyExtension` for an empty
 * string, or `ForbiddenCharacter` with its zero-based UTF-16 index. The
 * message contains only the code after the fixed prefix.
 */
export const extension = /* @__PURE__ */ flow(safeExtension, dataOrThrow);
