import type {
  InvalidRoute as RouteFault,
  NotARoute as RouteKindFault,
} from "../domain/invalid-route.ts";
import type { NonEmpty } from "../domain/list.ts";
import type {
  InvalidPath,
  InvalidSegment,
  ListRefusal,
} from "./coded-failure.ts";
import type {
  UnreadableParameter as ReadFault,
  UnreadableRoute as UrlFault,
  UnwritableParameter as WriteFault,
  UnwritableRoute as ValuesFault,
} from "./invalid-route-values.ts";
import type { NotAFunction as ComparisonFault } from "./conversion-faults.ts";
import type { NoCommonPattern as PatternFault } from "./route-pattern.ts";

/**
 * Replaces a fault's `_tag` with a public `code`, and the fields that
 * `Written` names with their public forms. For example,
 * `{ _tag: "Fragment", index: 2 }` becomes `{ code: "Fragment", index: 2 }`.
 *
 * It is private for the reason that `coded-failure.ts` gives for its own: the
 * declarations of a program then spell the type out and do not try to name it.
 */
type Coded<Fault, Written = object> = {
  readonly [
    Key in keyof Fault as Key extends "_tag" ? "code" : Key
  ]: Key extends keyof Written ? Written[Key] : Fault[Key];
};

/** The public form of a refused name. */
interface NameReason {
  readonly reason: InvalidSegment<"url">;
}

/**
 * Why a description does not give a route. A `name` in it is a valid one of
 * the description. A refused name has only its `position`: its index in the
 * list of the path, or among the names of the query as `Reflect.ownKeys` gives
 * them, from 0. The name itself is left out, because a failure can end up in a
 * log and the name may come from someone else.
 */
export type InvalidRoute = Coded<RouteFault, NameReason>;

/**
 * The value is not a route. TypeScript refuses such a call, but a value of
 * type `any` can still arrive, and so can `structuredClone(route)`, which is an
 * empty object. A route from a second copy of Hodos is refused too.
 */
export type NotARoute = Coded<RouteKindFault>;

/**
 * Why one parameter of a query cannot be read. `position` is the place of a
 * bad item among the items of a list, from 0. `expected` says in a few words
 * what the conversion takes, such as `"a whole number"`.
 */
export type UnreadableParameter = Coded<ReadFault>;

/**
 * Why a URL does not give the values of a route. An `index`
 * counts UTF-16 units of the whole URL from 0, as `url[index]` does. The only
 * text from the URL a failure can carry is `.` or `..` in `DotSegment`, or
 * text a program's own conversion puts in `expected`.
 *
 * `NoMatch` means that the URL has a valid path that differs from this route.
 * Its `problem` says where it stops matching. `position` counts names from 0,
 * as the path of `parts` does. For the route `/users/:id/edit`:
 *
 * | URL | `problem` | `position` |
 * | --- | --- | --- |
 * | `/users/7/view` | `"otherName"` | 2, the first fixed name that differs |
 * | `/users/7` | `"tooShort"` | 2, the first name that the URL lacks |
 * | `/users/7/edit/x` | `"tooLong"` | 3, the first name too many |
 * | `/users/7/edit/` | `"trailingSlash"` | none |
 *
 * `parts(route).path[position]` is what the route has there. For `"tooLong"` it
 * has nothing. Answer a visitor with a plain 404, and keep the failure for the
 * log of the program, because it says something about the routes that exist.
 */
export type UnreadableRoute = Coded<
  UrlFault,
  {
    readonly reason: InvalidPath<"url">;
    readonly failures: NonEmpty<UnreadableParameter>;
  }
>;

/** Why one parameter of a query cannot be written. A list has one fault. */
export type UnwritableParameter = Coded<WriteFault>;

/**
 * Why values do not give a URL. `InvalidPathValue` has `expected` if the
 * conversion refused the value, and `reason` if its text is not a name that a
 * URL can have, such as `..`. `UndeclaredValue` has the `position` of the first
 * value that the route does not declare, counted from 0 as in `InvalidRoute`,
 * and leaves out its name, because the values can come from someone else.
 */
export type UnwritableRoute = Coded<
  ValuesFault,
  NameReason & { readonly failures: NonEmpty<UnwritableParameter> }
>;

/**
 * Why a route has no pattern that every router reads the same way: one of its
 * fixed names has a character outside `A-Z a-z 0-9 . _ ~ -`.
 */
export type NoCommonPattern = Coded<PatternFault>;

/** The comparison that `conversionFaults` was given is not a function. */
export type NotAFunction = Coded<ComparisonFault>;

/** Every failure of a route, and that of a call of `conversionFaults`. */
export type RouteFailure =
  | InvalidRoute
  | NotARoute
  | UnreadableRoute
  | UnwritableRoute
  | NoCommonPattern
  | ListRefusal
  | NotAFunction;
