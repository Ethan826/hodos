import type * as callable from "../domain/function-kind.ts";
import type * as fault from "../domain/invalid-zipper.ts";
import type { ClashOf } from "../domain/tree-name.ts";
import type * as kind from "../domain/zipper-kind.ts";
import type { ListRefusal } from "./coded-failure.ts";

/**
 * Replaces a fault's `_tag` with a public `code`, and keeps its fields. It is
 * private for the reason that `coded-failure.ts` gives for its own: the
 * declarations of a program then spell the type out and do not try to name it.
 */
type Coded<Fault> = {
  readonly [
    Key in keyof Fault as Key extends "_tag" ? "code" : Key
  ]: Fault[Key];
};

/** There is no entry with that name, or a path leads to none. */
export type MissingEntry = Coded<fault.MissingEntry>;

/** The zipper is at the top of its tree, and the call needs a folder above. */
export type NoParent = Coded<fault.NoParent>;

/** Another entry of the same folder has the name already. */
export type NameTaken = Coded<fault.NameTaken>;

/**
 * An entry of a tree of routes would have two parameters just below it.
 * `names` has the name of the one that is there, or comes first, and that of
 * the second one.
 */
export type SecondParameter = Coded<fault.SecondParameter>;

/** What else can refuse a name. For a tree of files it is `never`. */
export type NameClash<N> = Coded<ClashOf<N>>;

/** Why a list of entries does not make a tree of routes. */
export type InvalidRouteEntries = InvalidEntries | SecondParameter;

/**
 * The value is not a zipper, or its names are of the wrong kind. For example,
 * `safeRouteTo` refuses a zipper over a tree of files. A value of type `any`
 * can bypass TypeScript's check. A zipper from another copy of Hodos or an
 * empty object made by `structuredClone(zipper)` also gives this failure.
 */
export type NotAZipper = Coded<kind.NotAZipper>;

/** The value is not a tree, or its names are of another kind. */
export type NotATree = Coded<kind.NotATree>;

/** The value that should work out new values is not a function. */
export type NotAFunction = Coded<callable.NotAFunction>;

/** The limit of calls at once is not a whole number from 1 or `Infinity`. */
export type InvalidConcurrency = Coded<kind.InvalidConcurrency>;

/**
 * The first argument of `traverse` or `sequence` in the entry for fp-ts is not
 * an applicative, such as `TE.ApplicativePar`.
 */
export type NotAnApplicative = Coded<kind.NotAnApplicative>;

/**
 * Why a list of entries does not make a tree. A `position` counts the entries
 * from 0. `NotAnEntry` has that of the first item that is not a pair of a
 * valid name and a tree with names of the same kind. `RepeatedName` gives
 * the earliest entry whose name occurs again later. The name may come from
 * outside the program, so the failure gives only the index for logging.
 */
export type InvalidEntries =
  Coded<fault.RepeatedName> | Coded<kind.NotAnEntry> | ListRefusal;

/** The same, or the word for the target is not one that Hodos has. */
export type InvalidTree = InvalidEntries | Coded<kind.NotATarget>;

/** A property of a fault, with its name. */
type Field = readonly [name: string, value: unknown];

/**
 * Writes the public form of a fault of trees and zippers, those of names,
 * paths, and lists included. Its `_tag` becomes the `code`, and its other
 * fields stay as they are. No such fault has another one inside.
 */
export function coded<Fault extends object>(problem: Fault): Coded<Fault>;
/** Renames the tag, and copies the fields. */
export function coded(problem: object): unknown {
  return Object.fromEntries(Object.entries(problem).map(codedField));
}

const codedField = ([name, value]: Field): Field => {
  switch (name) {
    case "_tag":
      return ["code", value];
    default:
      return [name, value];
  }
};
