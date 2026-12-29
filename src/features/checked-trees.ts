import { pipe } from "../domain/flow.ts";
import { hasOnlyItems, withoutHoles } from "../domain/holes.ts";
import type {
  RepeatedName,
  SecondParameter,
} from "../domain/invalid-zipper.ts";
import type { NotAList } from "../domain/list.ts";
import { isList, isPlainPair, notAList } from "../domain/list.ts";
import type { Result } from "../domain/result.ts";
import { all, fail, flatMap, map, mapError } from "../domain/result.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import type { Part } from "../domain/route-types.ts";
import { routeKind } from "../domain/route-tree-name.ts";
import type { Segment } from "../domain/segment.ts";
import type { Target } from "../domain/target.ts";
import type { ClashOf, NameKind } from "../domain/tree-name.ts";
import { segmentKinds } from "../domain/tree-name.ts";
import type { Entry, Tree } from "../domain/tree.ts";
import { entryOf, makeTree } from "../domain/tree.ts";
import type { Zipper } from "../domain/zipper.ts";
import { atTop } from "../domain/zipper.ts";
import type {
  NotAnEntry,
  NotATarget,
  NotATree,
} from "../domain/zipper-kind.ts";
import {
  checkAnyTree,
  checkTarget,
  checkTree,
  notAnEntry,
} from "../domain/zipper-kind.ts";

/**
 * The name of an entry as a caller writes it. In a tree of routes that is a
 * text for a fixed name, or a parameter that `param` made.
 */
export type NameInput<N> = N extends PathPiece ? Part : N;

/**
 * The other direction: the type of names that a tree has if a caller can write
 * this for one. A function that gets the name before the tree needs it.
 */
export type NameFor<Input> = Input extends Part ? PathPiece : Input;

/** A name and the tree below it, as a caller writes them. */
export type NamedTree<N, A> = readonly [name: NameInput<N>, tree: Tree<N, A>];

/** What a caller writes for the entries below another one. */
type Children<N, A> = ReadonlyArray<readonly [name: unknown, tree: Tree<N, A>]>;

/** Why a list of entries does not make a tree. */
export type InvalidEntries = NotAList | NotAnEntry | RepeatedName;

/** Makes a tree whose names are those of a target. */
export const treeOf = <T extends Target, A>(
  target: T,
  value: A,
  children: Children<Segment<T>, A>,
): Result<Tree<Segment<T>, A>, NotATarget | InvalidEntries> => {
  const make = (checked: T) =>
    makeNamed(segmentKinds[checked], value, children);
  return pipe(target, checkTarget, flatMap(make));
};

/** Makes a tree whose names are the pieces of routes. */
export const routeTreeOf = <A>(
  value: A,
  children: Children<PathPiece, A>,
): Result<Tree<PathPiece, A>, InvalidEntries | SecondParameter> =>
  makeNamed(routeKind, value, children);

/** Stands at the top of a tree with names of any kind. */
export const zipperOf = <N, A>(
  tree: Tree<N, A>,
): Result<Zipper<N, A>, NotATree> => pipe(tree, checkAnyTree, map(atTop<N, A>));

const makeNamed = <N, A>(
  kind: NameKind<N>,
  value: A,
  children: Children<N, A>,
): Result<Tree<N, A>, InvalidEntries | ClashOf<N>> => {
  const make = (entries: ReadonlyArray<Entry<N, A>>) =>
    makeTree({ kind, value, entries });
  return pipe(readEntries(kind, children), flatMap(make));
};

/**
 * Reads the pairs of a list. A list with a hole is refused, and so is one
 * with a named key, which would be lost: a program that writes such a key may
 * believe that it has an effect.
 */
const readEntries = <N, A>(
  kind: NameKind<N>,
  children: Children<N, A>,
): Result<ReadonlyArray<Entry<N, A>>, NotAList | NotAnEntry> =>
  isList(children) && hasOnlyItems(children)
    ? all(withoutHoles(children).map(readEntry<N, A>(kind)))
    : fail(notAList());

/**
 * Reads one pair by index, because a program can replace its iterator. One
 * with a named key is refused, as the list is.
 */
const readEntry =
  <N, A>(kind: NameKind<N>) =>
  (
    pair: Children<N, A>[number],
    position: number,
  ): Result<Entry<N, A>, NotAnEntry> => {
    const refuse = () => notAnEntry(position);
    if (!isPlainPair(pair)) return fail(refuse());
    const { 0: input, 1: below } = pair;
    const withTree = (name: N) => {
      const join = (tree: Tree<N, A>) => entryOf(name, tree);
      return pipe(below, checkTree(kind), map(join));
    };
    return pipe(kind.admit(input), flatMap(withTree), mapError(refuse));
  };
