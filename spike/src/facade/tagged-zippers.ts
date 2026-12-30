// What the entries for zippers share if the failures in their results have a
// `_tag`.

export type { InvalidRoute } from "../domain/invalid-route.ts";
export type {
  MissingEntry,
  NameTaken,
  NoParent,
  RepeatedName,
  SecondParameter,
} from "../domain/invalid-zipper.ts";
export type { NotAList } from "../domain/list.ts";
export type { NotAName } from "../domain/name-kind.ts";
export type { NotAPath } from "../domain/path-kind.ts";
export type {
  NotAnEntry,
  NotATarget,
  NotATree,
  NotAZipper,
} from "../domain/zipper-kind.ts";
export type { InvalidEntries } from "../features/checked-trees.ts";

// A program names this one only in its declarations.
export type { ClashOf } from "../domain/tree-name.ts";
