import type { InvalidSegment } from "../domain/invalid-segment.ts";
import type { TaggedUnion } from "../domain/tagged.ts";

/** Why an untrusted name failed a rule beyond Windows admission. */
export type UploadFault = TaggedUnion<{
  NameTooLong: { bytes: number };
  DirectionMark: { index: number };
  InvisibleCharacter: { index: number };
  PrivateCharacter: { index: number };
  LookAlike: { index: number };
  EscapedCharacter: { index: number };
  LookAlikeName: object;
  LeadingCharacter: object;
  ShortName: object;
  WhiteSpace: { index: number };
}>;

/**
 * Why an untrusted name was refused. Each index counts zero-based
 * UTF-16 units in the input. A fault found after Unicode normalization has
 * an index only if it also identifies the position in the original input.
 */
export type InvalidUploadSegment = InvalidSegment<"win32"> | UploadFault;

/** The name's byte count exceeds the upload limit. */
export const nameTooLong = (bytes: number): UploadFault => ({
  _tag: "NameTooLong",
  bytes,
});

/** The name has a direction mark at this index. */
export const directionMark = (index: number): UploadFault => ({
  _tag: "DirectionMark",
  index,
});

/** The name has an invisible character without a permitted use here. */
export const invisibleCharacter = (index: number): UploadFault => ({
  _tag: "InvisibleCharacter",
  index,
});

/** The name has a private-use character or noncharacter at this index. */
export const privateCharacter = (index: number): UploadFault => ({
  _tag: "PrivateCharacter",
  index,
});

/**
 * A character at this index, or a sequence that starts there, can become a
 * separator.
 */
export const lookAlike = (index: number): UploadFault => ({
  _tag: "LookAlike",
  index,
});

/** The name has an unsafe escape starting at this index. */
export const escapedCharacter = (index: number): UploadFault => ({
  _tag: "EscapedCharacter",
  index,
});

/**
 * The name can acquire unsafe text after Unicode normalization or conversion
 * to an older Windows character set (a code page).
 */
export const lookAlikeName = (): UploadFault => ({ _tag: "LookAlikeName" });

/** The first character can give the name a special meaning. */
export const leadingCharacter = (): UploadFault => ({
  _tag: "LeadingCharacter",
});

/** The name has the shape of a Windows short name. */
export const shortName = (): UploadFault => ({ _tag: "ShortName" });

/**
 * White space at the end of a name, or a run of three or more white space
 * characters, with the zero-based UTF-16 index of the run's first character.
 */
export const whiteSpace = (index: number): UploadFault => ({
  _tag: "WhiteSpace",
  index,
});
