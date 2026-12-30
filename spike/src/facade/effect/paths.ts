import { Context, Layer } from "effect";
import type { NativePaths } from "./native.ts";
import { posixPaths, win32Paths } from "./native.ts";

/**
 * The path functions of the system that a program runs on. The program asks
 * for `Paths` and names no system. Its setup provides one of the two layers.
 * Neither layer asks which system it is on.
 */
export class Paths extends Context.Service<Paths, NativePaths>()(
  "hodos-path/Paths",
) {
  /** Supplies the service that reads slash roots and uses slash separators. */
  static readonly layerPosix = /* @__PURE__ */ Layer.succeed(Paths, posixPaths);
  /** Supplies the service that reads Windows drive and share roots. */
  static readonly layerWin32 = /* @__PURE__ */ Layer.succeed(Paths, win32Paths);
}
