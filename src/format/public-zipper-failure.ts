import type { NotAFunction } from "../domain/function-kind.ts";
import type * as fault from "../domain/invalid-zipper.ts";
import type { NotAName } from "../domain/name-kind.ts";
import type { NotAPath } from "../domain/path-kind.ts";
import type * as kind from "../domain/zipper-kind.ts";
import type { InvalidEntries } from "../features/checked-trees.ts";
import { coded } from "./coded-zipper-failure.ts";

// Each name below is for what one public function can report.

/** Writes that a value is not a zipper. */
export const zipperFailure = coded<kind.NotAZipper>;
/** Writes that a value is not a tree. */
export const treeKindFailure = coded<kind.NotATree>;
/** Writes that a value is not an applicative. */
export const applicativeFailure = coded<kind.NotAnApplicative>;
/** Writes why entries do not make a tree. */
export const entriesFailure = coded<InvalidEntries>;
/** Writes the same for a tree of routes. */
export const routeEntriesFailure = coded<
  InvalidEntries | fault.SecondParameter
>;
/** Writes the same for a tree whose names are those of a target. */
export const treeFailure = coded<InvalidEntries | kind.NotATarget>;
/** Writes why a zipper did not go down to a name. */
export const downFailure = coded<
  kind.NotAZipper | NotAName | fault.MissingEntry
>;
/** Writes why a zipper did not go along a path. */
export const followFailure = coded<
  kind.NotAZipper | NotAPath | fault.MissingEntry
>;
/** Writes why a zipper did not go up, or its focus was not taken out. */
export const parentFailure = coded<kind.NotAZipper | fault.NoParent>;
/** Writes why a tree was not put at the focus. */
export const replaceFailure = coded<kind.NotAZipper | kind.NotATree>;
/** Writes why an entry was not added. */
export const insertFailure = coded<
  | kind.NotAZipper
  | NotAName
  | kind.NotATree
  | fault.NameTaken
  | fault.SecondParameter
>;
/** Writes why an entry did not get another name. */
export const renameFailure = coded<
  | kind.NotAZipper
  | NotAName
  | fault.NoParent
  | fault.NameTaken
  | fault.SecondParameter
>;
/** Writes why no new values were worked out. */
export const changeFailure = coded<kind.NotAZipper | NotAFunction>;
/** Writes that a limit is outside the positive safe integers and `Infinity`. */
export const concurrencyFailure = coded<kind.InvalidConcurrency>;
