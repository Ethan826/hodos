// What the entries for Effect, neverthrow and fp-ts export unchanged. A wrong
// description of a route is a mistake in the program, so the functions that
// take one throw in every entry, and the cause has a `code`. A program whose
// names come from a file can use the entry
// `hodos-path/routes`, which also gives that failure as a value.

export type * from "./named-types.ts";
export * from "./shared.ts";
export { append, pattern, route } from "./describing.ts";
