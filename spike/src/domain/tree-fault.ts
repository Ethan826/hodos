import { pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import type { RepeatedName } from "./invalid-zipper.ts";
import { repeatedName } from "./invalid-zipper.ts";
import { flatMap, fromNullishOr, getOrElse } from "./option.ts";
import type { ClashOf, NameKind } from "./tree-name.ts";

/** Something with a name, such as an entry of a tree. */
interface Named<out N> {
  readonly name: N;
}

/** Names beside each other, and what there is to know about them. */
interface Names<N> {
  readonly kind: NameKind<N>;
  readonly entries: ReadonlyArray<Named<N>>;
}

/**
 * The caller passes the index of an entry whose key occurs again later in
 * the list. Returns the name kind's `ClashOf` if it reports a clash with the
 * next entry sharing that key, or `RepeatedName(position)` otherwise.
 */
export const faultAt =
  <N>({ kind, entries }: Names<N>) =>
  (position: number): RepeatedName | ClashOf<N> => {
    const { name } = itemAt(entries, position);
    const key = kind.keyOf(name);
    const isNext = (other: Named<N>, index: number) =>
      index > position && kind.keyOf(other.name) === key;
    const clashWith = (other: Named<N>) => kind.clash(name, other.name);
    const repeat = () => repeatedName(position);
    return pipe(
      entries.find(isNext),
      fromNullishOr,
      flatMap(clashWith),
      getOrElse<RepeatedName | ClashOf<N>>(repeat),
    );
  };
