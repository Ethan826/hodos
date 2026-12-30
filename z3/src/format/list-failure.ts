import type { InvalidText as TextFault } from "../domain/invalid-text.ts";
import { isRefusedText } from "../domain/invalid-text.ts";
import type { NotAList } from "../domain/list.ts";
import type { Target } from "../domain/target.ts";
import type { InvalidText, NameFailure } from "./coded-failure.ts";
import { listFailure } from "./kind-failure.ts";
import {
  nativeText,
  posixText,
  urlText,
  windowsText,
} from "./public-failure.ts";

/** Writes the fault of a list using its target's name converter. */
const listWith =
  <T extends Target>(convert: (fault: TextFault<T>) => NameFailure<T>) =>
  (fault: TextFault<T> | NotAList): InvalidText<T> =>
    isRefusedText(fault) ? convert(fault) : listFailure();

/** Writes the fault of a list of POSIX names. */
export const posixList = /* @__PURE__ */ listWith<"posix">(posixText);

/** Writes the fault of a list of URL names. */
export const urlList = /* @__PURE__ */ listWith<"url">(urlText);

/** Writes the fault of a list of Windows names. */
export const windowsList = /* @__PURE__ */ listWith<"win32">(windowsText);

/** Writes the fault of a list of native names. */
export const nativeList = /* @__PURE__ */ listWith<"native">(nativeText);
