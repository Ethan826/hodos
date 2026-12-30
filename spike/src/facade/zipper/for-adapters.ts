// The adapters export the same functions where nothing can be refused but a
// value of the wrong kind. These throw a plain Error with a coded cause.

export type * from "./named-types.ts";
export * from "./reading.ts";
