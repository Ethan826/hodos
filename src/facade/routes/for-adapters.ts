// The adapters export the same route constructors, conversions and helpers.
// The constructors throw a plain Error with a coded cause for a wrong
// description. The main entry also offers constructors that return a failure.

export type * from "./named-types.ts";
export * from "./shared.ts";
export { append, pattern, route } from "./describing.ts";
