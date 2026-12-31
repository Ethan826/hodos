import type { Tree } from "./tree.ts";
import type { Comonad, Traversable } from "./type-classes.ts";
import type { TypeLambda } from "./type-lambda.ts";
import type { Zipper } from "./zipper.ts";
import { extract } from "./zipper.ts";
import { extend, map } from "./zipper-extend.ts";
import { mapTree, traverse, traverseTree } from "./zipper-traverse.ts";

/** `Tree` as a type constructor. `Fixed` is the type of its names. */
export interface TreeLambda extends TypeLambda {
  readonly type: Tree<this["Fixed"], this["Value"]>;
}

/** `Zipper` as a type constructor. `Fixed` is the type of its names. */
export interface ZipperLambda extends TypeLambda {
  readonly type: Zipper<this["Fixed"], this["Value"]>;
}

/** `Zipper` as a functor and a comonad in the value at each entry. */
export const zipperComonad: Comonad<ZipperLambda> = { map, extend, extract };

/** `Zipper` as a context whose values can be traversed. */
export const zipperTraversable: Traversable<ZipperLambda> = { map, traverse };

/** `Tree` as a context whose values can be traversed. */
export const treeTraversable: Traversable<TreeLambda> = {
  map: mapTree,
  traverse: traverseTree,
};
