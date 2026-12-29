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
export {
  sequence,
  sequenceAsync,
  traverse,
  traverseAsync,
} from "./traversing.ts";
export type {
  NameRefusal,
  PathRefusal,
} from "../../../format/coded-failure.ts";
export type { InvalidRoute } from "../../../format/coded-route-failure.ts";
export type * from "../../../format/coded-zipper-failure.ts";
