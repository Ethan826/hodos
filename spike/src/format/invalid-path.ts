import type { Expected } from "./expected-word.ts";
import { expectedAnchor } from "./expected-word.ts";
import type { InvalidText } from "../domain/invalid-text.ts";
import { isRefusedText } from "../domain/invalid-text.ts";
import type { NotAList } from "../domain/list.ts";
import type { NotAPath } from "../domain/path-kind.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import type { NotText } from "../domain/text.ts";
import type { Anchor, Endpoint, Target } from "../domain/target.ts";

/**
 * Why a text is not the path that the caller asked for. `position` counts
 * the names of the path from 0. URL encoding faults hold only that position.
 * A URL name fault's index counts UTF-16 units of its decoded name.
 */
export type InvalidPath<T extends Target> =
  CommonPathFault<T> | (T extends "url" ? InvalidEncoding : never);

/** The name failure shared by path readers and directory construction. */
export type InvalidName<T extends Target> = TaggedUnion<{
  InvalidName: InvalidText<T>;
}>;

/** Why a list of texts does not give a directory. */
export type InvalidList<T extends Target> = NotAList | InvalidName<T>;

/** Path faults that every target can report. */
export type CommonPathFault<T extends Target> =
  | NotText
  | TaggedUnion<{
      InvalidRoot: object;
      WrongAnchor: { expected: Anchor };
      WrongEndpoint: { expected: Endpoint<T> };
    }>
  | InvalidName<T>;

/** A malformed escape, invalid UTF-8 or unacceptable URL spelling. */
type InvalidEncoding = TaggedUnion<{ InvalidEncoding: { position: number } }>;

/** The encoding fault at the given name position. */
export const invalidEncoding = (position: number): InvalidEncoding => ({
  _tag: "InvalidEncoding",
  position,
});

/** The failure of a text whose root the target does not allow. */
export const invalidRoot = (): RootFault => ({ _tag: "InvalidRoot" });

/**
 * Why a path service cannot write a value: it is not a native path, or its
 * root belongs to the other system.
 */
export type UnwritablePath = NotAPath | RootFault;

/** The root is unsupported by the reader or writer. */
export type RootFault = Extract<
  CommonPathFault<never>,
  { readonly _tag: "InvalidRoot" }
>;

/**
 * The failure of a path that does not start where it was expected to. It has
 * no `expected` when the caller asked for something other than an anchor.
 */
export const wrongAnchor = (anchor: Anchor): InvalidPath<never> => ({
  _tag: "WrongAnchor",
  ...expectedAnchor(anchor),
});

/**
 * The failure of a path that does not end as it was expected to. It has no
 * `expected` when the caller asked for something other than an endpoint of
 * the target.
 */
export const wrongEndpoint = <T extends Target>(
  expectedEnd: Expected<Endpoint<T>>,
): InvalidPath<T> => ({ _tag: "WrongEndpoint", ...expectedEnd });

/** Tags the refused name of a list, and leaves `NotAList` as it is. */
export const invalidList = <T extends Target>(
  fault: InvalidText<T> | NotAList,
): InvalidList<T> => (isRefusedText(fault) ? invalidName(fault) : fault);

/** The failure of one name in the path. */
export const invalidName = <T extends Target>(
  name: InvalidText<T>,
): InvalidName<T> => ({ _tag: "InvalidName", ...name });
