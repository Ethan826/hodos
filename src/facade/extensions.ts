import { readExtension } from "../domain/extension.ts";
import { flow } from "../domain/flow.ts";
import { extensionFailure } from "../format/public-failure.ts";
import { toSafe } from "./safe-result.ts";
import { dataOrThrow } from "./throwing.ts";

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Reports an empty extension or the first forbidden character,
 * with its zero-based UTF-16 index.
 */
export const safeExtension = /* @__PURE__ */ flow(
  readExtension,
  /* @__PURE__ */ toSafe(extensionFailure),
);

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. On refusal throws a plain Error whose cause is the failure
 * from `safeExtension` and whose message contains only its code after
 * the fixed prefix.
 */
export const extension = /* @__PURE__ */ flow(safeExtension, dataOrThrow);
