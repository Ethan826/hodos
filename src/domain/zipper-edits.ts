import { flow, identity, pipe } from "./flow.ts";
import type { NameTaken, NoParent } from "./invalid-zipper.ts";
import { nameTaken, noParent } from "./invalid-zipper.ts";
import type { Option } from "./option.ts";
import {
  flatMap as flatMapOption,
  map as mapOption,
  match,
  none,
} from "./option.ts";
import type { Result } from "./result.ts";
import { flatMap, fromOption, map, refuseFault } from "./result.ts";
import type { Entry, Tree } from "./tree.ts";
import {
  entryAt,
  entryOf,
  kindOf,
  positionOfKey,
  setValue,
  valueOf,
} from "./tree.ts";
import { addEntry, dropEntry } from "./tree-edits.ts";
import type { ClashOf } from "./tree-name.ts";
import type { Place, Zipper } from "./zipper.ts";
import { focusOf, moveTo, placeOf, replace } from "./zipper.ts";

/**
 * Changes the value of the entry at the focus. The entries below it and its
 * name stay, so the shape of the whole tree does too. It takes the same time
 * however many entries there are.
 */
export const edit =
  <A>(change: (value: A) => A) =>
  <N>(zipper: Zipper<N, A>): Zipper<N, A> => {
    const focus = focusOf(zipper);
    const edited = pipe(focus, setValue(change(valueOf(focus))));
    return pipe(zipper, replace(edited));
  };

/**
 * Adds a tree as the last entry below the focus, and stays at the focus. A
 * name that an entry there has is refused, and so is a second parameter.
 */
export const insert =
  <N, A>(name: N, tree: Tree<N, A>) =>
  (zipper: Zipper<N, A>): Result<Zipper<N, A>, NameTaken | ClashOf<N>> => {
    const focus = focusOf(zipper);
    const add = () =>
      pipe(zipper, replace(pipe(focus, addEntry(entryOf(name, tree)))));
    return pipe(focus, faultOf(name, isAny), refuseFault(add));
  };

/**
 * Takes the focus out, with everything below it, and goes to the folder
 * above. The top cannot be taken out, because a zipper always has a tree.
 */
export const remove = <N, A>(
  zipper: Zipper<N, A>,
): Result<Zipper<N, A>, NoParent> => {
  const takeOut = ({ above, position }: Place<N, A>) =>
    pipe(above, replace(pipe(focusOf(above), dropEntry(position))));
  return pipe(placeOf(zipper), mapOption(takeOut), fromOption(noParent));
};

/**
 * Gives the entry at the focus another name, in the same place among the
 * others. The top has no name to change, and a name that another entry of the
 * folder has is refused. The name that the entry has already is accepted.
 */
export const rename =
  <N>(name: N) =>
  <A>(
    zipper: Zipper<N, A>,
  ): Result<Zipper<N, A>, NoParent | NameTaken | ClashOf<N>> => {
    const giveName = (place: Place<N, A>) => pipe(zipper, moveTo(place));
    return pipe(
      placeOf(zipper),
      fromOption(noParent),
      flatMap(flow(renamed(name), map(giveName))),
    );
  };

/** Gives a place another name, unless an entry beside it is in the way. */
const renamed =
  <N>(name: N) =>
  <A>(place: Place<N, A>): Result<Place<N, A>, NameTaken | ClashOf<N>> => {
    const isAnother = (position: number) => position !== place.position;
    const give = () => ({ ...place, name });
    return pipe(
      focusOf(place.above),
      faultOf(name, isAnother),
      refuseFault(give),
    );
  };

const isAny = (): boolean => true;

/** Says why a name cannot stand beside the entries that `counts` accepts. */
const faultOf =
  <N>(name: N, counts: (position: number) => boolean) =>
  (tree: Tree<N, unknown>): Option<NameTaken | ClashOf<N>> => {
    const { clash } = kindOf(tree);
    const describe = (entry: Entry<N, unknown>): NameTaken | ClashOf<N> =>
      pipe(
        clash(entry.name, name),
        match({ onNone: nameTaken, onSome: identity<ClashOf<N>> }),
      );
    const describeAt = (position: number) =>
      counts(position)
        ? pipe(tree, entryAt(position), mapOption(describe))
        : none();
    return pipe(tree, positionOfKey(name), flatMapOption(describeAt));
  };
