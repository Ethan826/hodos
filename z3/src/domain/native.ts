import type { Constructors, Vocabulary } from "./constructors.ts";
import {
  directoryFromIn,
  directoryIn,
  emptySegments,
  fileIn,
} from "./constructors.ts";
import { pipe } from "./flow.ts";
import type { Path } from "./path.ts";
import { startOf } from "./path.ts";
import { admitChecked } from "./segment.ts";
import type { NativeRoot } from "./start.ts";
import { startRoot } from "./start.ts";
import type { Anchor, Endpoint } from "./target.ts";
import { windowsNameFault } from "./win32-names.ts";

/** The common target and endpoint words of both services. */
const vocabulary: Vocabulary<"native"> = {
  target: "native",
  directory: "dir",
  file: "file",
};

/** Checks a name by the Windows rules, which also make it valid on POSIX. */
export const segment: Constructors<"native">["segment"] =
  /* @__PURE__ */ admitChecked(vocabulary.target, windowsNameFault);

/** Makes a relative directory from the names in order. */
export const directory = /* @__PURE__ */ directoryIn(vocabulary);

/** The relative directory with no names. */
export const empty = /* @__PURE__ */ directory(emptySegments);

/** Checks each name in order and returns the first failure or the directory. */
export const directoryFrom: Constructors<"native">["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment);

/** Makes a relative file from one name. */
export const file = /* @__PURE__ */ fileIn(vocabulary);

/** Describes the stored start, preserving its anchor in the root type. */
export const rootOf = <A extends Anchor>(
  path: Path<"native", A, Endpoint<"native">>,
): NativeRoot<A> => pipe(path, startOf, startRoot);
