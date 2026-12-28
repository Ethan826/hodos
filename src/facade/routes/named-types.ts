// The compiler writes these types into the declarations of a program that
// exports a route, or what a function here gives. It can name a type there
// only if the entry exports it. A program has no other use for them.

export type {
  AppendedAfter,
  Closed,
  Open,
  WithoutQuery,
  WithTrailingSlash,
} from "../../domain/route-end-types.ts";
export type { CheckPath, CheckQuery } from "../../domain/route-name-types.ts";
export type {
  Flat,
  Joined,
  NoQuery,
  PathValues,
  RequiredValues,
  ValueOf,
  WithDescription,
} from "../../domain/route-types.ts";
export type {
  InvalidPath,
  InvalidSegment,
  ListRefusal,
} from "../../format/coded-failure.ts";
export type { QueryDescription } from "./typed.ts";
