import { flow, pipe } from "./flow.ts";
import { last } from "./list.ts";
import { flatMap, getOrElse, map, match, none, some } from "./option.ts";
import type { Option } from "./option.ts";
import { shownBy } from "./shown.ts";
import type { NameKind } from "./tree-name.ts";
import type { Entry, Tree } from "./tree.ts";
import {
  entriesOf,
  entryAt,
  entryOf,
  kindOf,
  positionOf,
  valueOf,
} from "./tree.ts";
import { setEntry } from "./tree-edits.ts";
import { unfold } from "./unfold.ts";

/**
 * Where an entry is in the folder above it. `above` is a zipper at that
 * folder as it was on the way down, so it lacks the later edits below it.
 */
export interface Place<in out N, out A> {
  readonly above: Zipper<N, A>;
  readonly position: number;
  readonly name: N;
}

/** What a zipper is made of. */
interface Parts<N, A> {
  readonly focus: Tree<N, A>;
  readonly place: Option<Place<N, A>>;
}

/**
 * One place in a tree, together with all of the rest of the tree. Think of
 * a shell that stands in a folder. It can go into a folder or back up, and it
 * can change what is there. The place where it stands is called the focus.
 *
 * A zipper is immutable. A move or an edit gives a new one and leaves the old
 * one as it was. The new one shares every part of the tree that did not
 * change. An edit changes only the focus, and `up` puts the change into the
 * folder above, so several edits in one place cost one copy of that folder.
 *
 * Two zippers at the same place in equal trees give the same answers to every
 * function. Do not compare them with a deep comparison, such as `deepEqual` of
 * Node. After an edit, a zipper still holds the old folder above it until it
 * goes up, so two of them can answer alike and differ inside. Compare what
 * `root` and `segments` give. Trees can be compared deeply.
 *
 * The name comes from the fastener: the tree opens at the focus and closes
 * again on the way up.
 * @see Huet, The Zipper (1997)
 * https://doi.org/10.1017/S0956796897002864
 */
export interface Zipper<in out N, out A> {
  readonly [contents]: Parts<N, A>;
  /** Nothing is known of the way here. `RouteZipper` says more. */
  readonly [way]?: unknown;
}

/**
 * The key of what TypeScript knows of the names by which a program moved. It
 * is for the compiler, and no zipper has a value there.
 */
export declare const way: unique symbol;

/** The key that a zipper's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Zipper");

/** A zipper at the top of a tree. */
export const atTop = <N, A>(focus: Tree<N, A>): Zipper<N, A> =>
  seal({ focus, place: Object.freeze(none()) });

/** The tree at the focus: the entry itself and everything below it. */
export const focusOf = <N, A>(zipper: Zipper<N, A>) => zipper[contents].focus;

/** Where the focus is in the folder above it. The top has no such place. */
export const placeOf = <N, A>(zipper: Zipper<N, A>): Option<Place<N, A>> =>
  zipper[contents].place;

/** What the names of the tree are. */
export const zipperKind = <N>(zipper: Zipper<N, unknown>): NameKind<N> =>
  kindOf(focusOf(zipper));

/** The value of the entry at the focus. */
export const extract = <N, A>(zipper: Zipper<N, A>): A =>
  valueOf(focusOf(zipper));

/** Puts another tree at the focus, and leaves everything else. */
export const replace =
  <N, A>(focus: Tree<N, A>) =>
  (zipper: Zipper<N, A>): Zipper<N, A> =>
    seal({ focus, place: placeOf(zipper) });

/**
 * Gives the entry at the focus another name. The top has none, and stays as
 * it is. The caller has checked that no other entry beside it has the key.
 */
export const setName =
  <N>(name: N) =>
  <A>(zipper: Zipper<N, A>): Zipper<N, A> => {
    const stay = () => zipper;
    const give = (place: Place<N, A>) =>
      seal({ focus: focusOf(zipper), place: placeAt({ ...place, name }) });
    return pipe(placeOf(zipper), map(give), getOrElse(stay));
  };

/** Goes to the entry at an index of the focus, if there is one. */
export const enter =
  (position: number) =>
  <N, A>(above: Zipper<N, A>): Option<Zipper<N, A>> => {
    const zipperAt = within(above);
    const enterEntry = (entry: Entry<N, A>) => zipperAt(entry, position);
    return pipe(focusOf(above), entryAt(position), map(enterEntry));
  };

/** A zipper at each entry just below the focus, in order. */
export const children = <N, A>(
  above: Zipper<N, A>,
): ReadonlyArray<Zipper<N, A>> => entriesOf(focusOf(above)).map(within(above));

/** Goes to the entry with a name just below the focus. */
export const down =
  <N>(name: N) =>
  <A>(zipper: Zipper<N, A>): Option<Zipper<N, A>> => {
    const enterHere = (position: number) => pipe(zipper, enter(position));
    return pipe(focusOf(zipper), positionOf(name), flatMap(enterHere));
  };

/**
 * Goes to the folder above, with the changes that were made below it. Right
 * after `down`, this is the very zipper that `down` started from. After an
 * edit that made another tree or got another name, it is a new one, even if
 * the values and texts in them are the same. At the top there is no folder
 * above.
 */
export const up = <N, A>(zipper: Zipper<N, A>): Option<Zipper<N, A>> =>
  pipe(placeOf(zipper), map(closeOver(focusOf(zipper))));

/**
 * Goes down through the names in order. An empty list stays at the focus. A
 * name that is missing gives `None`, and the names after it are not looked
 * up. This is one `down` after another, written as a fold, because 100,000
 * calls inside each other would fill the stack.
 */
export const follow =
  <N>(names: ReadonlyArray<N>) =>
  <A>(zipper: Zipper<N, A>): Option<Zipper<N, A>> => {
    const goDown = (reached: Option<Zipper<N, A>>, name: N) =>
      pipe(reached, flatMap(down(name)));
    return names.reduce(goDown, some(zipper));
  };

/** The places on the way from the focus to the top, the nearest first. */
export const placesOf = <N, A>(
  zipper: Zipper<N, A>,
): ReadonlyArray<Place<N, A>> =>
  pipe(zipper, unfold(flow(placeOf, map(climb))));

/** The names on the way from the top to the focus. The top has none. */
export const segments = <N>(zipper: Zipper<N, unknown>): ReadonlyArray<N> =>
  placesOf(zipper).map(nameOf).reverse();

/** Goes to the top of the tree, with every change that was made. */
export const top = <N, A>(zipper: Zipper<N, A>): Zipper<N, A> => {
  const stay = () => zipper;
  const passed = pipe(zipper, unfold(flow(up<N, A>, map(twice))));
  return pipe(last(passed), getOrElse(stay));
};

/** The whole tree, with every change that was made. */
export const root = <N, A>(zipper: Zipper<N, A>): Tree<N, A> =>
  focusOf(top(zipper));

/** Whether an unknown value holds the private key of a zipper. */
export const isAnyZipper = (
  input: unknown,
): input is Zipper<unknown, unknown> =>
  typeof input === "object" && input !== null && contents in input;

/** Makes the zipper at an entry of the folder where `above` is. */
const within =
  <N, A>(above: Zipper<N, A>) =>
  ({ name, tree }: Entry<N, A>, position: number): Zipper<N, A> =>
    seal({ focus: tree, place: placeAt({ above, position, name }) });

/** Puts the focus back into the folder above it. */
const closeOver =
  <N, A>(tree: Tree<N, A>) =>
  ({ above, position, name }: Place<N, A>): Zipper<N, A> => {
    const isUnchanged = (entry: Entry<N, A>) =>
      entry.tree === tree && entry.name === name;
    const close = () =>
      pipe(
        above,
        replace(pipe(focusOf(above), setEntry(position, entryOf(name, tree)))),
      );
    const keep = (entry: Entry<N, A>) => (isUnchanged(entry) ? above : close());
    return pipe(
      focusOf(above),
      entryAt(position),
      match({ onNone: close, onSome: keep }),
    );
  };

const placeAt = <N, A>(place: Place<N, A>): Option<Place<N, A>> =>
  Object.freeze(some(Object.freeze(place)));

/** The place, and the zipper from which the way goes on. */
const climb = <N, A>(
  place: Place<N, A>,
): readonly [Place<N, A>, Zipper<N, A>] => [place, place.above];

/** A zipper as an item of a list and as the state for the next step. */
const twice = <N, A>(
  zipper: Zipper<N, A>,
): readonly [Zipper<N, A>, Zipper<N, A>] => [zipper, zipper];

const nameOf = <N>({ name }: Place<N, unknown>): N => name;

/** Stores the parts behind a private symbol and freezes them. */
const seal = <N, A>(parts: Parts<N, A>): Zipper<N, A> =>
  Object.freeze({ __proto__: shownZipper, [contents]: Object.freeze(parts) });

/** What `console.log` prints for a zipper. Another value stays as it is. */
const describeZipper = (value: unknown): unknown =>
  isAnyZipper(value) ? shownParts(value) : value;

/** The parts of a zipper that inspection prints. */
const shownParts = <N>(zipper: Zipper<N, unknown>) => {
  const { word, show } = zipperKind(zipper);
  return {
    kind: word,
    segments: segments(zipper).map(show),
    value: extract(zipper),
  };
};

/** The prototype of every zipper. */
const shownZipper = /* @__PURE__ */ shownBy(describeZipper);
