import type { TaggedUnion } from "./tagged.ts";
import type { Target } from "./target.ts";
import type { NotText } from "./text.ts";

/** The names that mean a directory itself or its parent, never a child. */
export type DotName = "." | "..";

/** The faults that a name can have on every target. */
type CommonFault =
  | NotText
  | TaggedUnion<{
      EmptySegment: object;
      DotSegment: { text: DotName };
      UnpairedSurrogate: { index: number };
      ForbiddenCharacter: { index: number };
    }>;

/** The faults that only a Windows name can have. */
type WindowsFault = TaggedUnion<{
  TrailingDotOrSpace: { index: number };
  ReservedName: object;
}>;

/** The failure of a text with a forbidden character at `index`. */
export type ForbiddenCharacter = Extract<
  CommonFault,
  { readonly _tag: "ForbiddenCharacter" }
>;

/**
 * Why a text fails a target's name rules. Each `index` counts JavaScript
 * string units (UTF-16) from zero. In `"\u{1F600}/"`, the slash is at
 * index 2 because the emoji occupies two units.
 */
export type InvalidSegment<T extends Target> =
  CommonFault | (T extends "win32" | "native" ? WindowsFault : never);

/** The failure of a text with no characters. */
export const emptySegment: CommonFault = { _tag: "EmptySegment" };

/** The failure of `.` or `..`. */
export const dotSegment = (text: DotName): CommonFault => ({
  _tag: "DotSegment",
  text,
});

/** The failure of a text with half of a surrogate pair at `index`. */
export const unpairedSurrogate = (index: number): CommonFault => ({
  _tag: "UnpairedSurrogate",
  index,
});

/** The failure of a text with a character its target refuses at `index`. */
export const forbiddenCharacter = (index: number): ForbiddenCharacter => ({
  _tag: "ForbiddenCharacter",
  index,
});

/** The failure of a Windows name that ends in dots or spaces, from `index`. */
export const trailingDotOrSpace = (index: number): WindowsFault => ({
  _tag: "TrailingDotOrSpace",
  index,
});

/** The failure of a name that Windows keeps for a device, such as `NUL`. */
export const reservedName = (): WindowsFault => ({ _tag: "ReservedName" });
