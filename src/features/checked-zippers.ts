import { pipe } from "../domain/flow.ts";
import { checkFunction } from "../domain/function-kind.ts";
import type { MissingEntry } from "../domain/invalid-zipper.ts";
import { missingEntry, noParent } from "../domain/invalid-zipper.ts";
import { checkPath, notAPath, relativePathOf } from "../domain/path-kind.ts";
import type { NotAPath } from "../domain/path-kind.ts";
import type { Path } from "../domain/path.ts";
import { segmentsOf } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { fail, flatMap, fromOption, map } from "../domain/result.ts";
import type { Segment } from "../domain/segment.ts";
import type { Endpoint, Target } from "../domain/target.ts";
import type { Tree } from "../domain/tree.ts";
import { isTargetWord } from "../domain/tree-name.ts";
import type { Zipper } from "../domain/zipper.ts";
import * as core from "../domain/zipper.ts";
import * as edits from "../domain/zipper-edits.ts";
import { checkTree, checkZipper } from "../domain/zipper-kind.ts";

// Each function checks what kind of values it got, and then calls Domain. The
// zipper is checked first, because it says which names the others must have.

/** Goes to the entry with a name just below the focus. */
export const goDown = <N, A>(zipper: Zipper<N, A>, name: unknown) => {
  const go = (checked: N) =>
    pipe(zipper, core.down(checked), fromOption(missingEntry));
  return pipe(zipper, checkNameFor(name), flatMap(go));
};

/** Goes to the folder above the focus. */
export const goUp = <N, A>(zipper: Zipper<N, A>) => {
  const go = (checked: Zipper<N, A>) =>
    pipe(core.up(checked), fromOption(noParent));
  return pipe(zipper, checkZipper, flatMap(go));
};

/** Goes down along a relative path of the target. */
export const goAlong = <T extends Target, A>(
  zipper: Zipper<Segment<T>, A>,
  path: Path<T, "rel", Endpoint<T>>,
) => {
  type Way = typeof path;
  const checkWay = (): Result<Way, NotAPath> => checkOwnPath(zipper, path);
  const go = (way: Way): Result<Zipper<Segment<T>, A>, MissingEntry> =>
    pipe(zipper, core.follow(segmentsOf(way)), fromOption(missingEntry));
  return pipe(zipper, checkZipper, flatMap(checkWay), flatMap(go));
};

/** Puts another tree at the focus. */
export const replaceFocus = <N, A>(zipper: Zipper<N, A>, tree: Tree<N, A>) => {
  const put = (checked: Tree<N, A>) => pipe(zipper, core.replace(checked));
  return pipe(zipper, checkTreeFor(tree), map(put));
};

/** Gives the entry at the focus a value worked out from its old one. */
export const editFocus = <N, A>(
  zipper: Zipper<N, A>,
  change: (value: A) => A,
) => {
  const checkGiven = () => checkFunction(change);
  const run = (checked: typeof change) => pipe(zipper, edits.edit(checked));
  return pipe(zipper, checkZipper, flatMap(checkGiven), map(run));
};

/** Adds a named tree as the last entry below the focus. */
export const insertEntry = <N, A>(
  zipper: Zipper<N, A>,
  input: unknown,
  tree: Tree<N, A>,
) => {
  const checkTreeHere = (name: N) => {
    const checkOwn = checkTree(core.zipperKind(zipper));
    const add = (checked: Tree<N, A>) =>
      pipe(zipper, edits.insert(name, checked));
    return pipe(tree, checkOwn, flatMap(add));
  };
  return pipe(zipper, checkNameFor(input), flatMap(checkTreeHere));
};

/** Takes the focus out and goes to the folder above it. */
export const removeFocus = <N, A>(zipper: Zipper<N, A>) =>
  pipe(zipper, checkZipper, flatMap(edits.remove<N, A>));

/** Gives the focus another name. */
export const renameFocus = <N, A>(zipper: Zipper<N, A>, input: unknown) => {
  const give = (checked: N) => pipe(zipper, edits.rename(checked));
  return pipe(zipper, checkNameFor(input), flatMap(give));
};

/**
 * Checks that a path is a relative one of the target that the names have. A
 * tree of routes has no target, so it takes no path.
 */
const checkOwnPath = <N, P>(
  zipper: Zipper<N, unknown>,
  path: P,
): Result<P, NotAPath> => {
  const { word } = core.zipperKind(zipper);
  if (!isTargetWord(word)) return fail(notAPath());
  const check = checkPath(relativePathOf(word));
  return check(path);
};

/** Checks a zipper, and then reads a name of the kind that it has. */
const checkNameFor =
  (input: unknown) =>
  <N>(zipper: Zipper<N, unknown>) => {
    const read = () => core.zipperKind(zipper).admit(input);
    return pipe(zipper, checkZipper, flatMap(read));
  };

/** Checks a zipper, and then that a tree has the same kind of names. */
const checkTreeFor =
  <N, A>(tree: Tree<N, A>) =>
  (zipper: Zipper<N, unknown>) => {
    const check = () => {
      const checkOwn = checkTree(core.zipperKind(zipper));
      return checkOwn(tree);
    };
    return pipe(zipper, checkZipper, flatMap(check));
  };
