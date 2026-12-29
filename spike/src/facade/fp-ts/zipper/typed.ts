import type {
  Given,
  GivenEntered,
  GivenRaised,
  GivenRenamed,
  Waiting,
} from "../../../domain/route-zipper.ts";
import type { Either } from "fp-ts/lib/Either.js";
import type {
  MissingEntry,
  NameTaken,
  NoParent,
} from "../../../domain/invalid-zipper.ts";
import type { NotAName } from "../../../domain/name-kind.ts";
import type { Tree } from "../../../domain/tree.ts";
import type { ClashOf } from "../../../domain/tree-name.ts";
import type { Zipper } from "../../../domain/zipper.ts";
import type { NotATree, NotAZipper } from "../../../domain/zipper-kind.ts";
import * as core from "../../../features/checked-zippers.ts";
import { toEither } from "../either.ts";

// Here a function gets its zipper last, from a pipe. `W` is then its way,
// if it is a zipper over routes that knows it. The core knows nothing of ways,
// so these signatures supply them.

/** Goes down to a name. */
export function enter<N, A, W, Name>(
  focused: Waiting<N, A, W>,
  name: Name,
): Either<MissingEntry | NotAZipper | NotAName, GivenEntered<N, A, W, Name>>;
/** Goes down to a name. */
export function enter<N, A>(focused: Zipper<N, A>, name: unknown): unknown {
  return toEither(core.goDown(focused, name));
}

/** Goes to the folder above. */
export function raise<N, A, W>(
  focused: Waiting<N, A, W>,
): Either<NoParent | NotAZipper, GivenRaised<N, A, W>>;
/** Goes to the folder above. */
export function raise<N, A>(focused: Zipper<N, A>): unknown {
  return toEither(core.goUp(focused));
}

/** Takes the focus out. */
export function takeOut<N, A, W>(
  focused: Waiting<N, A, W>,
): Either<NoParent | NotAZipper, GivenRaised<N, A, W>>;
/** Takes the focus out. */
export function takeOut<N, A>(focused: Zipper<N, A>): unknown {
  return toEither(core.removeFocus(focused));
}

/** Adds an entry. */
export function add<N, A, W>(
  focused: Waiting<N, A, W>,
  name: unknown,
  tree: Tree<N, A>,
): Either<
  NameTaken | ClashOf<N> | NotAZipper | NotAName | NotATree,
  Given<N, A, W>
>;
/** Adds an entry. */
export function add<N, A>(
  focused: Zipper<N, A>,
  name: unknown,
  tree: Tree<N, A>,
): unknown {
  return toEither(core.insertEntry(focused, name, tree));
}

/** Gives the focus another name. */
export function giveName<N, A, W, Name>(
  focused: Waiting<N, A, W>,
  name: Name,
): Either<
  NoParent | NameTaken | ClashOf<N> | NotAZipper | NotAName,
  GivenRenamed<N, A, W, Name>
>;
/** Gives the focus another name. */
export function giveName<N, A>(focused: Zipper<N, A>, name: unknown): unknown {
  return toEither(core.renameFocus(focused, name));
}
