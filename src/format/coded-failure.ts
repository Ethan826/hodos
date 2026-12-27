import type {
  CommonPathFault,
  InvalidList,
  InvalidName,
  InvalidPath as PathFault,
  UnwritablePath as WriteFault,
} from "./invalid-path.ts";
import type { RootFault } from "./invalid-path.ts";
import type * as extension from "../domain/extension.ts";
import type { NotAList } from "../domain/list.ts";
import type { NotAName, NotANameAt } from "../domain/name-kind.ts";
import type { NotAPath } from "../domain/path-kind.ts";
import type * as segment from "../domain/invalid-segment.ts";
import type { InvalidText as TextFault } from "../domain/invalid-text.ts";
import type * as upload from "../features/invalid-upload.ts";
import type { InvalidShare as ShareFault } from "../domain/start.ts";
import type { Target } from "../domain/target.ts";

/**
 * Replaces a fault's `_tag` with a public `code`, including its nested
 * reason. For example, `{ _tag: "DotSegment", text: ".." }` becomes
 * `{ code: "DotSegment", text: ".." }`.
 * The public failure type is derived from the core fault's type.
 *
 * Keeping this helper private lets the declaration emitter spell out the
 * mapped type in an inferred return type. Exporting it from this module
 * makes the emitter try to name it when a consumer exports that return type.
 */
type Coded<Fault> = {
  readonly [
    Key in keyof Fault as Key extends "_tag" ? "code" : Key
  ]: Key extends "reason" ? Coded<Fault[Key]> : Fault[Key];
};

/**
 * Why a name was refused. Each index counts JavaScript string units
 * (UTF-16) from zero. In `"\u{1F600}/"`, the slash is at index 2 because
 * the emoji occupies two units.
 */
export type InvalidSegment<T extends Target> = Coded<segment.InvalidSegment<T>>;

/**
 * Why an untrusted name was refused. An index counts UTF-16 units
 * from zero and a length counts bytes. A fault found in the normalized
 * text has no index.
 */
export type InvalidUploadSegment = Coded<upload.InvalidUploadSegment>;

/**
 * Why a text failed to give the requested path. A name position counts
 * names from zero. URL encoding failures hold only their code and that
 * position. A URL name failure's index counts UTF-16 units of the decoded
 * name. `expected` is the anchor or the endpoint that the caller asked for.
 * It is missing when a program without types asked for some other value, so
 * that a failure never repeats that value.
 */
export type InvalidPath<T extends Target> = Coded<PathFault<T>>;

/**
 * Why a list of texts gave no directory. The code is `InvalidName` for the
 * first refused name, with its zero-based position in the list and the
 * reason, or `NotAList` when the input is not a list or has a hole.
 */
export type InvalidText<T extends Target> = Coded<InvalidList<T>>;

/** Path failures that every target can report. */
export type CommonPathFailure<T extends Target> = Coded<CommonPathFault<T>>;

/** An `InvalidName` fault with a zero-based name position and its reason. */
export type NameFailure<T extends Target> = Coded<InvalidName<T>>;

/** A name's zero-based position and the reason, which carries the code. */
export type RefusedText<T extends Target> = Coded<TextFault<T>>;

/** Why a Windows server or share name was refused. */
export type InvalidShare = Coded<ShareFault>;

/**
 * Why a text is not an extension: it is empty, it is not text at all, or it
 * has a refused character at a zero-based UTF-16 index.
 */
export type InvalidExtension = Coded<extension.InvalidExtension>;

/**
 * Why a path service cannot write a value. `InvalidRoot` means that the root
 * of the path belongs to the other system. `NotAPath` means that the value is
 * not a path of a path service, which TypeScript refuses in most calls. It
 * cannot refuse a copy that `structuredClone` made.
 */
export type UnwritablePath = Coded<WriteFault>;

/** Why a value is not a path that a function takes. */
export type PathRefusal = Coded<NotAPath>;

/** Why a value is not a name of the target. */
export type NameRefusal = Coded<NotAName>;

/** Why an item of a list is not a name of the target. */
export type ItemRefusal = Coded<NotANameAt>;

/** Why a value is not an extension. */
export type ExtensionRefusal = Coded<extension.NotAnExtension>;

/** Why a value is not a list. */
export type ListRefusal = Coded<NotAList>;

/** The refusal of a root. */
export type RootFailure = Coded<RootFault>;
