import type {
  CommonPathFailure,
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidUploadSegment,
  NameFailure,
  RootFailure,
  UnwritablePath,
} from "./coded-failure.ts";
import type { Expected } from "./expected-word.ts";
import {
  expectedAnchor,
  expectedNativeEnd,
  expectedUrlEnd,
} from "./expected-word.ts";
import type {
  CommonPathFault,
  InvalidPath as PathFault,
} from "./invalid-path.ts";
import type { UnwritablePath as WriteFault } from "./invalid-path.ts";
import { pathFailure } from "./kind-failure.ts";
import type * as extension from "../domain/extension.ts";
import type * as segment from "../domain/invalid-segment.ts";
import type * as upload from "../features/invalid-upload.ts";
import type { InvalidText as TextFault } from "../domain/invalid-text.ts";
import type { InvalidShare as ShareFault } from "../domain/start.ts";
import type { Endpoint, Target } from "../domain/target.ts";

/** Writes the reason an extension was refused. */
export const extensionFailure = (
  fault: extension.InvalidExtension,
): InvalidExtension => {
  switch (fault._tag) {
    case "NotText":
      return { code: "NotText" };
    case "EmptyExtension":
      return { code: "EmptyExtension" };
    case "ForbiddenCharacter":
      return forbiddenFailure(fault);
  }
};

/** Writes the reason a root cannot be read or written. */
export const rootFailure = (): RootFailure => ({ code: "InvalidRoot" });

/** Writes the refusal of a value that a path service cannot write. */
export const writeFailure = (fault: WriteFault): UnwritablePath => {
  switch (fault._tag) {
    case "InvalidRoot":
      return rootFailure();
    case "NotAPath":
      return pathFailure(fault);
  }
};

/** Writes a refused character's index in the original text. */
const forbiddenFailure = (
  fault: segment.ForbiddenCharacter,
): Extract<
  InvalidSegment<"posix">,
  { readonly code: "ForbiddenCharacter" }
> => ({
  code: "ForbiddenCharacter",
  index: fault.index,
});

/** Writes the name faults shared by POSIX, Windows and URL. */
export const commonSegment = (
  fault: segment.InvalidSegment<"posix">,
): InvalidSegment<"posix"> => {
  switch (fault._tag) {
    case "NotText":
      return { code: "NotText" };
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
    case "NotText":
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
    case "WhiteSpace":
      return { code: "WhiteSpace", index: fault.index };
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
    case "NotText":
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
  (fault: TextFault<T>): NameFailure<T> => ({
    code: "InvalidName",
    position: fault.position,
    reason: convert(fault.reason),
  });

/** Writes a refused name in a POSIX list or path. */
export const posixText = /* @__PURE__ */ textWith<"posix">(commonSegment);

/** Writes a refused name in a URL list or path. */
export const urlText = /* @__PURE__ */ textWith<"url">(commonSegment);

/** Writes a refused name in a Windows list or path. */
export const windowsText = /* @__PURE__ */ textWith<"win32">(windowsSegment);

/** Writes a refused native name using the Windows name codes. */
export const nativeText = /* @__PURE__ */ textWith<"native">(windowsSegment);

/**
 * Writes the path faults shared by all targets, with their own words. A wrong
 * word is already gone from the fault, which then has no `expected`. The types
 * leave that out, so the words are looked up again here.
 */
const pathWith =
  <T extends Target>(
    convert: (fault: TextFault<T>) => NameFailure<T>,
    expectedEnd: (word: Endpoint<T>) => Expected<Endpoint<T>>,
  ) =>
  (fault: CommonPathFault<T>): CommonPathFailure<T> => {
    switch (fault._tag) {
      case "NotText":
        return { code: "NotText" };
      case "InvalidRoot":
        return rootFailure();
      case "WrongAnchor":
        return { code: "WrongAnchor", ...expectedAnchor(fault.expected) };
      case "WrongEndpoint":
        return { code: "WrongEndpoint", ...expectedEnd(fault.expected) };
      case "InvalidName":
        return convert(fault);
    }
  };

/** Writes a fault found while reading a POSIX path. */
export const posixPath = /* @__PURE__ */ pathWith<"posix">(
  posixText,
  expectedNativeEnd,
);

/** Writes a fault found while reading a Windows path. */
export const windowsPath = /* @__PURE__ */ pathWith<"win32">(
  windowsText,
  expectedNativeEnd,
);

/** Writes a fault found while reading a native path. */
export const nativePath = /* @__PURE__ */ pathWith<"native">(
  nativeText,
  expectedNativeEnd,
);

const urlCommonPath = /* @__PURE__ */ pathWith<"url">(urlText, expectedUrlEnd);

/** Writes a URL path fault, including invalid percent encoding or spelling. */
export const urlPath = (fault: PathFault<"url">): InvalidPath<"url"> => {
  switch (fault._tag) {
    case "InvalidEncoding":
      return { code: "InvalidEncoding", position: fault.position };
    case "NotText":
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
