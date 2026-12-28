/** A record that says which variant of a union it is. */
interface Tagged {
  readonly _tag: string;
}

/** The variants of a tagged union with the given tags. */
export type TaggedAs<Fault, Tag extends string> = Extract<
  Fault,
  { readonly _tag: Tag }
>;

/**
 * Makes a guard for one variant of a tagged union. For example,
 * `isTagged("NoMatch")` accepts `{ _tag: "NoMatch" }` and narrows its type.
 * It is the form of Effect's `Predicate.isTagged` that takes the tag first.
 *
 * The input is already a tagged record. Use this to tell apart failures
 * with the same fields, such as two failures that both carry an index.
 */
export const isTagged =
  <Tag extends string>(tag: Tag) =>
  <Fault extends Tagged>(fault: Fault): fault is TaggedAs<Fault, Tag> => {
    switch (fault._tag) {
      case tag:
        return true;
      default:
        return false;
    }
  };
