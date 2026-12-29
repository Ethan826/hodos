import type { TaggedUnion } from "./tagged.ts";

/**
 * Two entries of one folder have the same name, or names that share a key and
 * so cannot be there together. `position` is the index of the first entry
 * whose key comes again. The name is left out, because a
 * failure can end up in a log and the name may come from someone else.
 */
export type RepeatedName = TaggedUnion<{ RepeatedName: { position: number } }>;

/** The folder has no entry with the name, or a path leads to none. */
export type MissingEntry = TaggedUnion<{ MissingEntry: object }>;

/** The zipper is at the top of its tree, where an entry has no name. */
export type NoParent = TaggedUnion<{ NoParent: object }>;

/** Another entry of the folder has the name already. */
export type NameTaken = TaggedUnion<{ NameTaken: object }>;

/**
 * An entry would have two parameters just below it. `names` has the name of
 * the parameter that is there, or comes first, and that of the second one. A
 * program writes these names itself, so the failure can show them.
 */
export type SecondParameter = TaggedUnion<{
  SecondParameter: { names: readonly [string, string] };
}>;

/** The failure of a list of entries in which a name comes again. */
export const repeatedName = (position: number): RepeatedName => ({
  _tag: "RepeatedName",
  position,
});

/** The failure of a second parameter beside a first one. */
export const secondParameter = (
  first: string,
  second: string,
): SecondParameter => ({ _tag: "SecondParameter", names: [first, second] });

/** The failure of a move to an entry that is not there. */
export const missingEntry = (): MissingEntry => ({ _tag: "MissingEntry" });

/** The failure of a move or an edit that needs a parent. */
export const noParent = (): NoParent => ({ _tag: "NoParent" });

/** The failure of an edit that would give two entries one name. */
export const nameTaken = (): NameTaken => ({ _tag: "NameTaken" });
