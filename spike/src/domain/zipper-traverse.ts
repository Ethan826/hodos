import { pipe } from "./flow.ts";
import { traverseList } from "./traverse-list.ts";
import type { Tree } from "./tree.ts";
import type { Applicative } from "./type-classes.ts";
import type { Kind, TypeLambda } from "./type-lambda.ts";
import type { Zipper } from "./zipper.ts";
import { atTop, focusOf } from "./zipper.ts";
import { map } from "./zipper-extend.ts";
import { fill, valuesOf } from "./zipper-rebuild.ts";

/**
 * Runs a step for the value of every entry of the whole tree, and collects
 * what the steps give in one zipper with the same focus. The order is that of
 * an indented list, from the top: an entry, then the entries below it. It
 * does not depend on the focus.
 */
export const traverse = <F extends TypeLambda>(applicative: Applicative<F>) => {
  const overList = traverseList(applicative);
  return <X, A, B>(step: (value: A) => Kind<F, X, B>) => {
    const collect = overList<X, A, B>(step);
    return <N>(zipper: Zipper<N, A>): Kind<F, X, Zipper<N, B>> => {
      const rebuild = (values: ReadonlyArray<B>) => fill(zipper, values);
      const put = applicative.map(rebuild);
      return pipe(zipper, valuesOf, collect, put<X>);
    };
  };
};

/**
 * Traverses a tree from its root, visiting each entry before its children
 * in their original order. The returned tree keeps its names and child order.
 */
export const traverseTree = <F extends TypeLambda>(
  applicative: Applicative<F>,
) => {
  const overZipper = traverse(applicative);
  return <X, A, B>(step: (value: A) => Kind<F, X, B>) => {
    const run = overZipper<X, A, B>(step);
    return <N>(tree: Tree<N, A>): Kind<F, X, Tree<N, B>> => {
      const toTree = applicative.map(focusOf<N, B>);
      return pipe(tree, atTop, run, toTree<X>);
    };
  };
};

/** Changes the value of every entry of a tree. */
export const mapTree = <A, B>(change: (value: A) => B) => {
  const changeAll = map(change);
  return <N>(tree: Tree<N, A>): Tree<N, B> =>
    pipe(tree, atTop, changeAll, focusOf);
};
