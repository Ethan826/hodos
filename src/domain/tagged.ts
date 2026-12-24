/**
 * A closed union of tagged records, one for each key of `Variants`. The key
 * becomes the `_tag`, and its value lists the other fields. It plays the
 * part of Effect's `Data.TaggedEnum` without the dependency.
 */
export type TaggedUnion<Variants extends Record<string, object>> = {
  readonly [Tag in keyof Variants]: Readonly<{ _tag: Tag } & Variants[Tag]>;
}[keyof Variants];
