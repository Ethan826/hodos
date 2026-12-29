export * from "../../zipper/for-adapters.ts";
export { edit, extend, map, replace } from "./changing.ts";
export {
  down,
  follow,
  insert,
  remove,
  rename,
  routeTo,
  routeTree,
  tree,
  up,
} from "./moving.ts";
export { Comonad, Foldable, Traversable, URI } from "./instances.ts";
export { sequence, traverse } from "./traversing.ts";
export type * from "../../tagged-zippers.ts";

// A program names these only in its declarations.
export type { NameFor } from "../../../features/checked-trees.ts";
export type {
  SequenceFew,
  SequenceMany,
  TraverseFew,
  TraverseMany,
} from "./traversing.ts";
