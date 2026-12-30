// TypeScript can name a type in a program's generated declarations only if the
// entry exports it. The route entries export these types so a program can
// export a route or a value of an inferred type. A program has no other use for
// them.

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
