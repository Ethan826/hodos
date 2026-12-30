import { Effect } from "effect";
import { ok, okAsync } from "neverthrow";
import * as either from "fp-ts/lib/Either.js";
import * as string from "fp-ts/lib/string.js";
import { posix } from "../../src/facade/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import {
  children,
  map,
  routeTree,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { names } from "../../test/facade/wrong-kinds.ts";
import type { Table } from "./untyped-calls.fixtures.ts";
import {
  constant,
  listParameter,
  parameter,
  takes,
  takesAny,
} from "./untyped-calls.fixtures.ts";
import {
  isEmptyList,
  isOneOf,
  isWholeList,
  never,
  path,
} from "./untyped-parameters.fixtures.ts";

const leaf = tree("posix", 1);
const top = zipper(tree("posix", 0, [[posix.segment("a"), leaf]]));
/** The entry `a`, which can go up, be taken out, and get another name. */
const [inner] = children(top);

/** A function that gives a wrong answer is not looked for here. */
const isFunction = (input: unknown) => typeof input === "function";

const zipperAs = (right: unknown) =>
  parameter("focused", right, ["NotAZipper"], never);
const focused = zipperAs(top);
const below = zipperAs(inner);
const atRoute = zipperAs(zipper(routeTree(0)));

const name = parameter(
  "name",
  names.posix,
  ["NotAName"],
  isOneOf([names.posix]),
);
const known = parameter(
  "name",
  posix.segment("a"),
  ["NotAName"],
  isOneOf([names.posix]),
);
const whole = parameter("tree", leaf, ["NotATree"], never);
const way = path("path", { target: "posix", anchor: "rel" });
const change = parameter("change", Number, ["NotAFunction"], isFunction);
const target = parameter("target", "posix", ["NotATarget"], never);
const value = parameter("value", 1, [], () => true);

/** A list that is left out is empty. */
const list = listParameter(
  "children",
  [],
  { isList: isWholeList, itemCode: "NotAnEntry" },
  input => input === undefined || isEmptyList(input),
);

const ofZipper = takes([focused]);

/** What every entry for zippers has in the same form. */
const shared: Table = {
  children: ofZipper,
  extract: ofZipper,
  focus: ofZipper,
  root: ofZipper,
  segments: ofZipper,
  zipper: takes([whole]),
};

/** The functions with the zipper first. */
const zipperFirst: Table = {
  edit: takesAny([[[focused, change]], [[change], [focused]]]),
  extend: takes([focused, change]),
  map: takes([focused, change]),
  replace: takes([focused, whole]),
};

const plainMoves: Table = {
  down: takes([focused, known]),
  follow: takes([focused, way]),
  insert: takes([below, name, whole]),
  remove: takes([below]),
  rename: takes([below, name]),
  routeTo: takes([atRoute]),
  routeTree: takes([value, list]),
  tree: takes([target, value, list]),
  up: takes([below]),
};

const safeName = (plain: string) =>
  "safe" + plain.charAt(0).toUpperCase() + plain.slice(1);

const safeMoves = Object.fromEntries(
  Object.entries(plainMoves).map(([plain, row]) => [safeName(plain), row]),
);

const succeed = (data: unknown): SafeResult<unknown, never> => ({
  success: true,
  data,
});

/** `traverse` with a step that succeeds, and `sequence` of such steps. */
const traversalsWith = (step: (data: unknown) => unknown) => ({
  traverse: takes([
    focused,
    parameter("step", step, ["NotAFunction"], isFunction),
  ]),
  sequence: takes([zipperAs(map(top, step))]),
});

const plainTraversals = traversalsWith(succeed);
const promised = traversalsWith(data => Promise.resolve(data));
const asyncTraversals = traversalsWith(data => okAsync(data));

const main: Table = {
  ...shared,
  ...zipperFirst,
  ...safeMoves,
  safeSequence: plainTraversals.sequence,
  safeTraverse: plainTraversals.traverse,
  routeTree: takes([value, list]),
  sequenceAsync: promised.sequence,
  traverseAsync: promised.traverse,
  tree: takes([target, value, list]),
};

const joining = parameter(
  "applicative",
  either.Applicative,
  ["NotAnApplicative"],
  never,
);
const eitherStep = parameter(
  "step",
  either.right,
  ["NotAFunction"],
  isFunction,
);

const sequenceIn = takes([joining], [zipperAs(map(top, either.right))]);
const withStep = takes([focused, change]);
const instance = { URI: constant };
/** An argument that Hodos hands on to `reduce` and does not check itself. */
const unchecked = (name: string, right: unknown) =>
  parameter(name, right, [], () => true);
const adding = unchecked("add", (left: unknown) => left);
const folds = {
  reduce: takes([focused, unchecked("start", 0), adding]),
  reduceRight: takes([focused, unchecked("start", 0), adding]),
  foldMap: takes([unchecked("monoid", string.Monoid)], [focused, adding]),
};

/** In fp-ts, each function with more arguments waits for the zipper. */
const fpTs: Table = {
  ...shared,
  ...plainMoves,
  edit: takes([change], [focused]),
  extend: takes([change], [focused]),
  map: takes([change], [focused]),
  replace: takes([whole], [focused]),
  down: takes([known], [focused]),
  follow: takes([way], [focused]),
  insert: takes([name, whole], [below]),
  rename: takes([name], [below]),
  Comonad: { ...instance, extend: withStep, extract: ofZipper, map: withStep },
  Foldable: { ...instance, ...folds },
  Traversable: {
    ...instance,
    ...folds,
    map: withStep,
    sequence: sequenceIn,
    traverse: takes([joining], [focused, eitherStep]),
  },
  URI: constant,
  traverse: takes([joining], [eitherStep], [focused]),
  sequence: sequenceIn,
};

/** The table of each entry for zippers, by its name in package.json. */
export const zipperTables = {
  "./effect/zipper": {
    ...shared,
    ...zipperFirst,
    ...plainMoves,
    ...traversalsWith(Effect.succeed),
  },
  "./fp-ts/zipper": fpTs,
  "./neverthrow/zipper": {
    ...shared,
    ...zipperFirst,
    ...plainMoves,
    ...traversalsWith(data => ok(data)),
    sequenceAsync: asyncTraversals.sequence,
    traverseAsync: asyncTraversals.traverse,
  },
  "./zipper": main,
} satisfies Readonly<Record<string, Table>>;
