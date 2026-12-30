/**
 * POSIX is the standard Linux and macOS follow for paths. The root is `/`.
 * An absolute path starts there (`/home/me`), while a relative path starts
 * at a directory supplied by the caller (`home/me`).
 *
 * POSIX permits every character in a name except slash and NUL
 * (U+0000, the character with code zero). A backslash and a colon are
 * ordinary characters in a name. `.` means the current directory and `..`
 * means its parent.
 * Hodos refuses them because every name must identify a child.
 *
 * Two leading slashes may have system-specific meaning, so Hodos refuses
 * paths starting `//`. Hodos also rejects unpaired UTF-16 surrogates (see
 * `segment-rules.ts`).
 * @see POSIX.1-2024, Base Definitions, sections 3.146 and 4.16
 * https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/
 */
import type { RootedConstructors, Vocabulary } from "./constructors.ts";
import {
  directoryFromIn,
  directoryIn,
  emptySegments,
  fileIn,
  rootIn,
} from "./constructors.ts";
import { admit } from "./segment.ts";
import { posixRefusedCharacter } from "./segment-rules.ts";
import { singleRoot } from "./start.ts";

/** The constructors that this module makes one by one. */
type Posix = RootedConstructors<"posix">;

/** The words of this target for the two ends of a path. */
export const vocabulary: Vocabulary<"posix"> = {
  target: "posix",
  directory: "dir",
  file: "file",
};

/**
 * Checks a text and makes it a POSIX name. Refuses empty text, `.` and `..`,
 * slash, NUL and unpaired surrogates. A valid name gives no protection
 * against symbolic links, or file systems that ignore letter case or
 * Unicode form.
 */
export const segment: Posix["segment"] = /* @__PURE__ */ admit(
  "posix",
  posixRefusedCharacter,
);

/** The relative directory reached through the names, in order. */
export const directory: Posix["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary);

/**
 * The relative directory with no names. Appending it changes nothing.
 */
export const empty: Posix["empty"] = /* @__PURE__ */ directory(emptySegments);

/**
 * Makes an absolute directory from the POSIX start.
 */
const rootAt = /* @__PURE__ */ rootIn(vocabulary);

/**
 * The absolute directory with no names.
 */
export const root: Posix["root"] = /* @__PURE__ */ rootAt(
  /* @__PURE__ */ singleRoot("posix"),
);

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. It gives only the first failure. An empty
 * list makes `empty`.
 */
export const directoryFrom: Posix["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment);

/** The relative file with one name. Append it to a directory. */
export const file: Posix["file"] = /* @__PURE__ */ fileIn(vocabulary);
