/** A record that says which variant of a union it is. */
interface Tagged {
  readonly _tag: string;
}

/**
 * Makes a guard for one variant of a tagged union. For example,
 * `isTagged("NoMatch")` accepts `{ _tag: "NoMatch" }` and narrows its type.
 * It is the form of Effect's `Predicate.isTagged` that takes the tag first.
 *
 * Effect accepts any value, and this guard only a tagged record. Two failures
 * with the same fields, such as an index, can be told apart in no other way.
 */
export const isTagged =
  <Tag extends string>(tag: Tag) =>
  <Fault extends Tagged>(
    fault: Fault,
  ): fault is Extract<Fault, { readonly _tag: Tag }> => {
    switch (fault._tag) {
      case tag:
        return true;
      default:
        return false;
    }
  };
