export * from "../../zipper/for-adapters.ts";
export { extend, map } from "../../zipper/changing.ts";
export { edit, replace } from "../../zipper/replacing.ts";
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
export { sequence, traverse } from "./traversing.ts";
export type { TraverseOptions } from "./traversing.ts";
export type * from "../../tagged-zippers.ts";
