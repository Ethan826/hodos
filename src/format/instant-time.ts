import type { Equivalence } from "../domain/equivalence.ts";
import { either, listOf, strictEqual } from "../domain/equivalence.ts";

/**
 * The time a Date stores in milliseconds since 1970-01-01T00:00:00Z.
 * Calling the built-in method bypasses any date methods supplied by the
 * caller. It works on dates made in another frame of a page.
 */
export const timeOf = (date: Date): number => Date.prototype.getTime.call(date);

/**
 * Checks for Date storage before calling `getTime`. A value inheriting
 * Date's methods, such as `Object.create(Date.prototype)`, has no time
 * of its own. Objects with a custom `Symbol.toStringTag` are refused
 * because the displayed tag could claim to be a Date.
 */
const isDate = (value: unknown): value is Date =>
  typeof value === "object"
  && value !== null
  && !(Symbol.toStringTag in value)
  && Object.prototype.toString.call(value) === "[object Date]";

/** An invalid date, such as `new Date(NaN)`, has no finite stored time. */
export const isInstant = (value: unknown): value is Date =>
  isDate(value) && Number.isFinite(timeOf(value));

/** Compares two dates by their time. */
export const isSameInstant: Equivalence = (self, that) =>
  isInstant(self) && isInstant(that) && timeOf(self) === timeOf(that);

const isSameItem = /* @__PURE__ */ either(strictEqual, isSameInstant);

/**
 * Compares two values of a program's own conversion, whose kind Hodos does
 * not know: dates by their time, lists item by item, and anything else with
 * `===`.
 */
export const isSameValue: Equivalence = /* @__PURE__ */ either(
  isSameItem,
  listOf(isSameItem),
);
