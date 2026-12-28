// When a program exports a route or an inferred result, TypeScript can use
// these names in the program's generated declarations.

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
