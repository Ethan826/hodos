import type {
  CommonPathFault,
  InvalidName,
  InvalidPath as PathFault,
  RootFault,
} from "./invalid-path.ts";
import type * as extension from "../domain/extension.ts";
import type * as segment from "../domain/invalid-segment.ts";
import type * as upload from "../features/invalid-upload-segment.ts";
import type { InvalidText as TextFault } from "../domain/invalid-text.ts";
import type { InvalidShare as ShareFault } from "../domain/start.ts";
import type { Target } from "../domain/target.ts";

/**
 * Replaces a fault's `_tag` with a public `code`, including its nested
 * reason. For example, `{ _tag: "DotSegment", text: ".." }` becomes
 * `{ code: "DotSegment", text: ".." }`.
 * The public failure type is derived from the core fault's type.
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
 * name.
 */
export type InvalidPath<T extends Target> = Coded<PathFault<T>>;

/**
 * The first refused name in a directory's texts, with code `InvalidName`,
 * its zero-based position in the list and the reason it was refused.
 */
export type InvalidText<T extends Target> = Coded<InvalidName<T>>;

/** Why a Windows server or share name was refused. */
export type InvalidShare = Coded<ShareFault>;

/** An empty extension or a refused character at a zero-based UTF-16 index. */
export type InvalidExtension = Coded<extension.InvalidExtension>;

/** A root that the supplied path service cannot write. */
export type UnwritablePath = Coded<RootFault>;

/** Writes the reason an extension was refused. */
export const extensionFailure = (
  fault: extension.InvalidExtension,
): InvalidExtension => {
  switch (fault._tag) {
    case "EmptyExtension":
      return { code: "EmptyExtension" };
    case "ForbiddenCharacter":
      return forbiddenFailure(fault);
  }
};

/** Writes the reason a root cannot be read or written. */
export const rootFailure = (): UnwritablePath => ({ code: "InvalidRoot" });

/** Writes a refused character's index in the original text. */
const forbiddenFailure = (
  fault: segment.ForbiddenCharacter,
): Coded<segment.ForbiddenCharacter> => ({
  code: "ForbiddenCharacter",
  index: fault.index,
});

/** Writes the name faults shared by POSIX, Windows and URL. */
export const commonSegment = (
  fault: segment.InvalidSegment<"posix">,
): InvalidSegment<"posix"> => {
  switch (fault._tag) {
    case "EmptySegment":
      return { code: "EmptySegment" };
    case "DotSegment":
      return { code: "DotSegment", text: fault.text };
    case "UnpairedSurrogate":
      return { code: "UnpairedSurrogate", index: fault.index };
    case "ForbiddenCharacter":
      return forbiddenFailure(fault);
  }
};

/** Writes Windows name faults, including the shared name faults. */
export const windowsSegment = (
  fault: segment.InvalidSegment<"win32">,
): InvalidSegment<"win32"> => {
  switch (fault._tag) {
    case "TrailingDotOrSpace":
      return { code: "TrailingDotOrSpace", index: fault.index };
    case "ReservedName":
      return { code: "ReservedName" };
    case "EmptySegment":
    case "DotSegment":
    case "UnpairedSurrogate":
    case "ForbiddenCharacter":
      return commonSegment(fault);
  }
};

/** Writes the first fault found in an untrusted name. */
export const uploadSegmentFailure = (
  fault: upload.InvalidUploadSegment,
): InvalidUploadSegment =>
  "index" in fault ? indexedUpload(fault) : otherUpload(fault);

/** Writes an upload fault with an index in the original text. */
const indexedUpload = (
  fault: Extract<upload.InvalidUploadSegment, { readonly index: number }>,
): InvalidUploadSegment => {
  switch (fault._tag) {
    case "DirectionMark":
      return { code: "DirectionMark", index: fault.index };
    case "InvisibleCharacter":
      return { code: "InvisibleCharacter", index: fault.index };
    case "PrivateCharacter":
      return { code: "PrivateCharacter", index: fault.index };
    case "LookAlike":
      return { code: "LookAlike", index: fault.index };
    case "EscapedCharacter":
      return { code: "EscapedCharacter", index: fault.index };
    case "TrailingDotOrSpace":
    case "UnpairedSurrogate":
    case "ForbiddenCharacter":
      return windowsSegment(fault);
  }
};

/** Writes an upload fault without a position in the original text. */
const otherUpload = (
  fault: Exclude<upload.InvalidUploadSegment, { readonly index: number }>,
): InvalidUploadSegment => {
  switch (fault._tag) {
    case "NameTooLong":
      return { code: "NameTooLong", bytes: fault.bytes };
    case "LookAlikeName":
      return { code: "LookAlikeName" };
    case "LeadingCharacter":
      return { code: "LeadingCharacter" };
    case "ShortName":
      return { code: "ShortName" };
    case "EmptySegment":
    case "DotSegment":
    case "ReservedName":
      return windowsSegment(fault);
  }
};

/** Gives a name failure its public code and zero-based position. */
const textWith =
  <T extends Target>(
    convert: (reason: segment.InvalidSegment<T>) => InvalidSegment<T>,
  ) =>
  (fault: TextFault<T>): InvalidText<T> => ({
    code: "InvalidName",
    position: fault.position,
    reason: convert(fault.reason),
  });

/** Writes a refused name in a POSIX directory or path. */
export const posixText = /* @__PURE__ */ textWith<"posix">(commonSegment);

/** Writes a refused name in a URL directory or path. */
export const urlText = /* @__PURE__ */ textWith<"url">(commonSegment);

/** Writes a refused name in a Windows directory or path. */
export const windowsText = /* @__PURE__ */ textWith<"win32">(windowsSegment);

/** Writes a refused native name using the Windows name codes. */
export const nativeText = /* @__PURE__ */ textWith<"native">(windowsSegment);

/** Writes the path faults shared by all targets using their name converter. */
const pathWith =
  <T extends Target>(convert: (fault: TextFault<T>) => InvalidText<T>) =>
  (fault: CommonPathFault<T>): Coded<CommonPathFault<T>> => {
    switch (fault._tag) {
      case "InvalidRoot":
        return rootFailure();
      case "WrongAnchor":
        return { code: "WrongAnchor", expected: fault.expected };
      case "WrongEndpoint":
        return { code: "WrongEndpoint", expected: fault.expected };
      case "InvalidName":
        return convert(fault);
    }
  };

/** Writes a fault found while reading a POSIX path. */
export const posixPath = /* @__PURE__ */ pathWith<"posix">(posixText);

/** Writes a fault found while reading a Windows path. */
export const windowsPath = /* @__PURE__ */ pathWith<"win32">(windowsText);

/** Writes a fault found while reading a native path. */
export const nativePath = /* @__PURE__ */ pathWith<"native">(nativeText);

const urlCommonPath = /* @__PURE__ */ pathWith<"url">(urlText);

/** Writes a URL path fault, including invalid percent encoding or spelling. */
export const urlPath = (fault: PathFault<"url">): InvalidPath<"url"> => {
  switch (fault._tag) {
    case "InvalidEncoding":
      return { code: "InvalidEncoding", position: fault.position };
    case "InvalidRoot":
    case "WrongAnchor":
    case "WrongEndpoint":
    case "InvalidName":
      return urlCommonPath(fault);
  }
};

/** Writes a share root fault with its name reason where present. */
export const shareFailure = (fault: ShareFault): InvalidShare => {
  switch (fault._tag) {
    case "InvalidServer":
      return { code: "InvalidServer" };
    case "InvalidShareName":
      return {
        code: "InvalidShareName",
        reason: windowsSegment(fault.reason),
      };
  }
};
