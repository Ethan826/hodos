import { flatMap, fromNullishOr, map, match, none, some } from "./option.ts";
import type { Option } from "./option.ts";
import { identity, pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import type { RepeatedName } from "./invalid-zipper.ts";
import { repeatedName } from "./invalid-zipper.ts";
import { findFirstIndex } from "./list.ts";
import type { Result } from "./result.ts";
import { refuseFault } from "./result.ts";
import { shownBy } from "./shown.ts";
import type { ClashOf, NameKind } from "./tree-name.ts";

/** One entry of a folder: a name, and the tree below it. */
export interface Entry<in out N, out A> {
  readonly name: N;
  readonly tree: Tree<N, A>;
}

/** What a tree is made of. */
interface Content<N, A> {
  readonly kind: NameKind<N>;
  readonly value: A;
  readonly entries: ReadonlyArray<Entry<N, A>>;
}

/** The index of each name among the entries, by the key of the name. */
type Positions = Readonly<Record<string, number>>;

/**
 * An immutable tree in memory, such as a snapshot of a folder. Each entry has
 * a value of type `A`, and any number of entries below it, in order. Each of
 * those has a name that no other entry beside it has. Hodos does not say
 * which entries are files. An entry with nothing below it can be a file or an
 * empty folder, and the value can say which.
 *
 * `N` is the type of the names, such as `Segment<"posix">`. `in out N`
 * requires exactly that type, so a tree of POSIX names cannot be used as one
 * of Windows names. `out A` lets a tree of numbers be used where a tree of
 * numbers or texts is accepted.
 */
export interface Tree<in out N, out A> {
  readonly [contents]: Content<N, A> & Derived;
}

/** What is worked out once, when a tree is made. */
interface Derived {
  readonly positions: Positions;
  /** The number of entries of the tree, the top included. */
  readonly size: number;
}

/** The key that a tree's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Tree");

/**
 * Makes a tree, or says which names cannot be there together. `RepeatedName`
 * has the index of the first entry whose key comes again. `SecondParameter`
 * has the name of that entry, and that of the next one with its key.
 *
 * On success, freezes the supplied list and each of its entry objects in place.
 */
export const makeTree = <N, A>(
  content: Content<N, A>,
): Result<Tree<N, A>, RepeatedName | ClashOf<N>> => {
  const { kind, entries } = content;
  const positions = positionsOf(content);
  const comesAgain = ({ name }: Entry<N, A>, position: number) =>
    positions[kind.keyOf(name)] !== position;
  const make = () => seal(content, positions);
  return pipe(
    entries,
    findFirstIndex(comesAgain),
    map(faultAt(content)),
    refuseFault(make),
  );
};

/**
 * Makes a tree from entries whose keys are known to differ. The caller has
 * checked that the entries can share a folder. Freezes the supplied list and
 * each of its entry objects in place.
 */
export const makeChecked = <N, A>(content: Content<N, A>): Tree<N, A> =>
  seal(content, positionsOf(content));

/**
 * Gives a tree another value and replaces its entries. The entry keys must
 * stay the same and in the same order so the index can be reused.
 */
export const refill = <N, A, B>(
  { [contents]: { kind, positions } }: Tree<N, A>,
  value: B,
  entries: ReadonlyArray<Entry<N, B>>,
): Tree<N, B> => seal({ kind, value, entries }, positions);

/**
 * Returns a new tree with the given top value. It reuses the entries, the
 * index, and the size, so it takes the same time however many entries there
 * are.
 */
export const setValue =
  <A>(value: A) =>
  <N>(tree: Tree<N, A>): Tree<N, A> =>
    hold({ ...tree[contents], value });

/** Puts a name and the tree below it together in an entry. */
export const entryOf = <N, A>(name: N, tree: Tree<N, A>): Entry<N, A> => ({
  name,
  tree,
});

/** The value of the entry at the top of a tree. */
export const valueOf = <N, A>(tree: Tree<N, A>): A => tree[contents].value;

/** The entries just below the top of a tree, in order. */
export const entriesOf = <N, A>(tree: Tree<N, A>): ReadonlyArray<Entry<N, A>> =>
  tree[contents].entries;

/** What the names of a tree are. */
export const kindOf = <N>(tree: Tree<N, unknown>): NameKind<N> =>
  tree[contents].kind;

/** The number of entries of a tree, the top included. */
export const sizeOf = <N>(tree: Tree<N, unknown>): number =>
  tree[contents].size;

/**
 * The index of the entry whose name has the same key. It takes the same time
 * however many entries there are. `Object.hasOwn` excludes inherited
 * properties such as `constructor`, which can also be an entry name.
 */
export const positionOfKey =
  <N>(name: N) =>
  ({ [contents]: { kind, positions } }: Tree<N, unknown>): Option<number> => {
    const key = kind.keyOf(name);
    return Object.hasOwn(positions, key)
      ? fromNullishOr(positions[key])
      : none();
  };

/**
 * The index of the entry with the same name. An entry that only has the same
 * key, such as another parameter, does not count.
 */
export const positionOf =
  <N>(name: N) =>
  (tree: Tree<N, unknown>): Option<number> => {
    const { isSame } = kindOf(tree);
    const keepSame = (position: number) => {
      const checkEntry = (entry: Entry<N, unknown>) =>
        isSame(entry.name, name) ? some(position) : none();
      return pipe(tree, entryAt(position), flatMap(checkEntry));
    };
    return pipe(tree, positionOfKey(name), flatMap(keepSame));
  };

/** The entry at an index, if there is one. */
export const entryAt =
  (position: number) =>
  <N, A>(tree: Tree<N, A>): Option<Entry<N, A>> =>
    fromNullishOr(entriesOf(tree)[position]);

/** Whether an unknown value holds the private key of a tree. */
export const isAnyTree = (input: unknown): input is Tree<unknown, unknown> =>
  typeof input === "object" && input !== null && contents in input;

/** Whether an unknown value is a tree whose names are of the given kind. */
export const isTree =
  <N>(kind: NameKind<N>) =>
  (input: unknown): input is Tree<N, unknown> =>
    isAnyTree(input) && kindOf(input).word === kind.word;

/** Says what is wrong with an entry and the next one that has its key. */
const faultAt =
  <N>({ kind, entries }: Content<N, unknown>) =>
  (position: number): RepeatedName | ClashOf<N> => {
    const { name } = itemAt(entries, position);
    const key = kind.keyOf(name);
    const isNext = (other: Entry<N, unknown>, index: number) =>
      index > position && kind.keyOf(other.name) === key;
    const clashWith = (other: Entry<N, unknown>) =>
      kind.clash(name, other.name);
    const repeat = () => repeatedName(position);
    return pipe(
      entries.find(isNext),
      fromNullishOr,
      flatMap(clashWith),
      match({ onNone: repeat, onSome: identity<ClashOf<N>> }),
    );
  };

/**
 * The index of each key. `Object.fromEntries` makes a property of its own
 * even for the name `__proto__`, which an assignment would not. If a key
 * comes twice, the later index stays. The order of the properties can differ
 * from that of the entries, and nothing reads it.
 */
const positionsOf = <N>({ kind, entries }: Content<N, unknown>): Positions => {
  const toProperty = (
    { name }: Entry<N, unknown>,
    position: number,
  ): readonly [string, number] => [kind.keyOf(name), position];
  return Object.fromEntries(entries.map(toProperty));
};

/**
 * Freezes the list and each entry so a caller holding either cannot replace
 * a name or subtree after the tree is built. Segment and route-piece
 * constructors freeze the names themselves.
 */
const seal = <N, A>(
  { kind, value, entries }: Content<N, A>,
  positions: Positions,
): Tree<N, A> => {
  entries.forEach(Object.freeze);
  return hold({
    kind,
    value,
    entries: Object.freeze(entries),
    positions: Object.freeze(positions),
    size: entries.reduce(addSize, 1),
  });
};

/** Stores the parts behind a private symbol. */
const hold = <N, A>(parts: Content<N, A> & Derived): Tree<N, A> =>
  Object.freeze({ __proto__: shownTree, [contents]: Object.freeze(parts) });

const addSize = <N>(sum: number, { tree }: Entry<N, unknown>): number =>
  sum + sizeOf(tree);

/** What `console.log` prints for a tree. Another value stays as it is. */
const describeTree = (value: unknown): unknown =>
  isAnyTree(value) ? shownParts(value) : value;

/** The parts of a tree that inspection prints, without those far below. */
const shownParts = <N>(tree: Tree<N, unknown>) => {
  const { word, show } = kindOf(tree);
  const textOfEntry = ({ name }: Entry<N, unknown>) => show(name);
  return {
    kind: word,
    value: valueOf(tree),
    names: entriesOf(tree).map(textOfEntry),
  };
};

/** The prototype of every tree. */
const shownTree = /* @__PURE__ */ shownBy(describeTree);
