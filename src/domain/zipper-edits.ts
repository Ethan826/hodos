import { pipe } from "./flow.ts";
import type { NameTaken, NoParent } from "./invalid-zipper.ts";
import { nameTaken, noParent } from "./invalid-zipper.ts";
import type { Option } from "./option.ts";
import {
  flatMap as flatMapOption,
  getOrElse,
  map as mapOption,
  none,
} from "./option.ts";
import type { Result } from "./result.ts";
import { flatMap, fromOption, refuseFault } from "./result.ts";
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
import { focusOf, placeOf, replace, setName } from "./zipper.ts";

/**
 * Changes the value of the entry at the focus. The entries below it and its
 * name stay, so the shape of the whole tree does too. Apart from the supplied
 * callback, this takes the same time however many entries there are. An
 * exception from the callback reaches the caller.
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
 * name whose key is already there is refused. For a second parameter, the
 * failure gives both names.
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
 * others. The top has no name to change. A key held by another entry is
 * refused. For a second parameter, the failure gives both names. The focus
 * can keep its key, including when it keeps its name.
 */
export const rename =
  <N>(name: N) =>
  <A>(
    zipper: Zipper<N, A>,
  ): Result<Zipper<N, A>, NoParent | NameTaken | ClashOf<N>> => {
    const give = () => pipe(zipper, setName(name));
    const check = ({ above, position }: Place<N, A>) => {
      const isAnother = (other: number) => other !== position;
      const fault = pipe(focusOf(above), faultOf(name, isAnother));
      return pipe(fault, refuseFault(give));
    };
    return pipe(placeOf(zipper), fromOption(noParent), flatMap(check));
  };

const isAny = (): boolean => true;

/** Reports a collision with an entry whose position `counts` accepts. */
const faultOf =
  <N>(name: N, counts: (position: number) => boolean) =>
  (tree: Tree<N, unknown>): Option<NameTaken | ClashOf<N>> => {
    const { clash } = kindOf(tree);
    const describe = (entry: Entry<N, unknown>): NameTaken | ClashOf<N> =>
      pipe(
        clash(entry.name, name),
        getOrElse<NameTaken | ClashOf<N>>(nameTaken),
      );
    const describeAt = (position: number) =>
      counts(position)
        ? pipe(tree, entryAt(position), mapOption(describe))
        : none();
    return pipe(tree, positionOfKey(name), flatMapOption(describeAt));
  };
