import { flow, pipe } from "../../domain/flow.ts";
import type { PathPiece } from "../../domain/route-pieces.ts";
import type { RouteZipper } from "../../domain/route-zipper.ts";
import type { Segment } from "../../domain/segment.ts";
import type { Target } from "../../domain/target.ts";
import type { Tree } from "../../domain/tree.ts";
import type { Zipper } from "../../domain/zipper.ts";
import * as core from "../../domain/zipper.ts";
import { checkZipper } from "../../domain/zipper-kind.ts";
import { zipperOf } from "../../features/checked-trees.ts";
import {
  treeKindFailure,
  zipperFailure,
} from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";

// These functions are the same in every entry for zippers. They take one
// argument, and fail only for a value of the wrong kind.

const treeOrThrow = /* @__PURE__ */ valueOrThrow(treeKindFailure);
const zipperOrThrow = /* @__PURE__ */ valueOrThrow(zipperFailure);

/**
 * Stands at the top of a tree of routes, and gives a `RouteZipper`. A zipper is
 * one place in a tree, together with all of the rest of the tree. The place
 * where it stands is called the focus. A move or an edit returns a zipper
 * without changing the original. Hodos uses the same object you put into a
 * tree in every zipper made from it. If you change that object, the change
 * is visible in all of them.
 *
 * TypeScript remembers the names by which the program moves from here, so
 * `safeRouteTo` can give a route with the types of its values.
 *
 * Do not compare two zippers with a deep comparison, such as `deepEqual` of
 * Node. After an edit, the zipper can still hold the old folder above it
 * until it goes up. Compare the trees from `root` deeply. For the places in
 * those trees, compare the route patterns that `pattern` gives for the
 * routes returned by `safeRouteTo` when both calls succeed.
 *
 * A value that is not a tree throws a plain `Error` whose `cause` has the
 * code `NotATree`.
 */
export function zipper<A>(
  whole: Tree<PathPiece, A>,
): RouteZipper<readonly [], A>;
/**
 * Stands at the top of a tree. A zipper is one place in a tree, together with
 * all of the rest of the tree. Think of a shell that stands in a folder: it
 * can go down into a folder, go back up, and change what is there. The place
 * where it stands is called the focus.
 *
 * Trees and zippers keep their structure. A move or an edit returns a zipper
 * without changing the original. Hodos uses the same object you put into a
 * tree in every zipper made from it. If you change that object, the change
 * is visible in all of them.
 *
 * Two zippers at the same place in equal trees give the same answers to every
 * function. Do not compare them with a deep comparison, such as `deepEqual` of
 * Node. After an edit, a zipper still holds the old folder above it until it
 * goes up, so two of them can answer alike and differ inside. Compare what
 * `root` and `segments` give. Trees can be compared deeply.
 *
 * A value that is not a tree throws a plain `Error` whose `cause` has the
 * code `NotATree`.
 *
 * For a tree of routes, TypeScript remembers the names by which the program
 * moves from here. The type is then a `RouteZipper`.
 */
export function zipper<N, A>(whole: Tree<N, A>): Zipper<N, A>;
/** The overloads add the empty way for a tree of routes. */
export function zipper<N, A>(whole: Tree<N, A>): unknown {
  return pipe(zipperOf(whole), treeOrThrow);
}

/**
 * Gives the value of the entry at the focus. Like the functions below, it
 * throws a plain `Error` for a value that is not a zipper. The `cause` has
 * the code `NotAZipper`.
 */
export const extract = <N, A>(focused: Zipper<N, A>): A =>
  pipe(required(focused), core.extract);

/**
 * Gives a zipper at each entry just below the focus, in order. An entry with
 * nothing below it gives an empty list. In a tree of routes, TypeScript
 * forgets the names on the way to each returned zipper.
 */
export const children = <N, A>(
  focused: Zipper<N, A>,
): ReadonlyArray<Zipper<N, A>> => pipe(required(focused), core.children);

/**
 * Gives the names on the way from the top to the focus, in a tree whose names
 * are those of a target. The list is empty at the top. The names do not say
 * whether the entry is a file, so this gives no path.
 * `posix.directory(segments(focused))` makes one.
 */
export const segments = <T extends Target, A>(
  focused: Zipper<Segment<T>, A>,
): ReadonlyArray<Segment<T>> => pipe(required(focused), core.segments);

/**
 * Gives the tree at the focus: the entry with everything below it. Insert it
 * somewhere else to copy a part of a tree.
 */
export const focus = <N, A>(focused: Zipper<N, A>): Tree<N, A> =>
  pipe(required(focused), core.focusOf);

/** Gives the whole tree, with every edit that was made on the way. */
export const root = <N, A>(focused: Zipper<N, A>): Tree<N, A> =>
  pipe(required(focused), core.root);

const required = /* @__PURE__ */ flow(checkZipper, zipperOrThrow);
