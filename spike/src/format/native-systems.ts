import { nativeFormat } from "./native.ts";
import { respell as respellPosix } from "./posix-lenient.ts";
import { locate as locatePosix } from "./posix-parse.ts";
import { spelling as posixSpelling } from "./posix-syntax.ts";
import { respell as respellWindows } from "./win32-lenient.ts";
import { locate as locateWindows } from "./win32-parse.ts";
import { spelling as windowsSpelling } from "./win32-syntax.ts";

/** Native paths as POSIX writes them. */
export const posixNative = /* @__PURE__ */ nativeFormat(
  "posix",
  posixSpelling,
  locatePosix,
  respellPosix,
);

/** Native paths as Windows writes them. */
export const win32Native = /* @__PURE__ */ nativeFormat(
  "win32",
  windowsSpelling,
  locateWindows,
  respellWindows,
);
