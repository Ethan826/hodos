/**
 * A Windows drive is a storage location named by a letter and colon (`C:`),
 * with root `C:\`.
 * `C:\docs` starts at that root. `C:docs` depends on the current directory
 * of drive C, and `\docs` lacks a drive. Hodos refuses these ambiguous
 * starts. A relative path such as `docs` needs a base supplied by the caller.
 *
 * A share is a folder made available on a server. A path beginning with two
 * backslashes names the server and then the share. Windows calls this a UNC
 * (Universal Naming Convention) path. `\\server\docs\` is the root of that
 * share. Hodos supports both drive and share roots.
 * @see Microsoft, File path formats on Windows systems
 * https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
import type { Constructors, Vocabulary } from "./constructors.ts";
import { pipe } from "./flow.ts";
import {
  directoryFromIn,
  directoryIn,
  emptySegments,
  fileIn,
  rootIn,
} from "./constructors.ts";
import type { Path } from "./path.ts";
import { startOf } from "./path.ts";
import type { Result } from "./result.ts";
import { map } from "./result.ts";
import type { DriveLetter } from "./drive-letter.ts";
import type { InvalidShare, WindowsRoot } from "./start.ts";
import { driveStart, shareStart, startRoot } from "./start.ts";
import type { Anchor, Endpoint } from "./target.ts";
import { segment } from "./win32-names.ts";

/** The common Windows name and relative path constructors. */
type Windows = Constructors<"win32">;

/** The Windows target and its endpoint vocabulary. */
export const vocabulary: Vocabulary<"win32"> = {
  target: "win32",
  directory: "dir",
  file: "file",
};

/** The relative directory reached through the names, in order. */
export const directory: Windows["directory"] =
  /* @__PURE__ */ directoryIn(vocabulary);

/**
 * The relative directory with no names.
 */
export const empty: Windows["empty"] = /* @__PURE__ */ directory(emptySegments);

/** The first name failure or the directory of the texts in order. */
export const directoryFrom: Windows["directoryFrom"] =
  /* @__PURE__ */ directoryFromIn(vocabulary, segment);

/** The relative file with one name. */
export const file: Windows["file"] = /* @__PURE__ */ fileIn(vocabulary);

/** Makes the root directory of a drive from one capital ASCII letter. */
export const drive = (letter: DriveLetter): Path<"win32", "abs", "dir"> =>
  rootAt(driveStart(letter));

/**
 * Makes a share root, preserving the spelling of the server and share.
 * The server starts with an ASCII letter or digit, followed by ASCII
 * letters, digits, dots, hyphens or underscores. The one other server is
 * `wsl$`, in any mix of ASCII letter case. Windows shows the files of a
 * Linux distribution below it (for example, `\\wsl$\Ubuntu\home\`).
 * The share is a valid Windows name other than the whole names `pipe`,
 * `mailslot` and `IPC$` in any mix of ASCII letter case.
 *
 * Named pipes and mailslots carry messages between programs (for example,
 * `\\server\pipe\name` and `\\.\mailslot\name`). `IPC$` is the share through
 * which Windows reaches the named pipes of a server. Hodos refuses these
 * names as share roots because they identify message channels. `IPC$` stays
 * a valid name for a file or directory.
 * A server fault precedes a share name fault.
 * @see Microsoft, Pipe Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/pipe-names
 * @see Microsoft, Mailslot Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/mailslot-names
 * @see Microsoft, IPC$ share and null session behavior in Windows
 * https://support.microsoft.com/help/3034016
 * @see Microsoft, Working across Windows and Linux file systems
 * https://learn.microsoft.com/en-us/windows/wsl/filesystems
 */
export const share = (
  server: string,
  name: string,
): Result<Path<"win32", "abs", "dir">, InvalidShare> =>
  pipe(shareStart(server, name), map(rootAt));

/**
 * Describes the root written in the path without consulting Windows.
 * A drive is named by a capital letter, and a share by its server and
 * shared folder. Relative paths have kind `"relative"`. Server and share
 * names retain their spelling, including letter case, and equality compares
 * them with that case. The returned object is frozen.
 *
 * A server name can be a NetBIOS name, DNS name or address, and can name
 * this computer (for example, `\\localhost\C$`).
 * https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats
 *
 * When Windows connects to a share using SMB (the Windows file sharing
 * protocol), it automatically attempts to authenticate and send credential
 * information for the current user to the server.
 * https://attack.mitre.org/techniques/T1187/
 *
 * DNS names are case insensitive. Compare DNS names without letter case.
 * https://www.rfc-editor.org/rfc/rfc4343
 *
 * Windows can assign a drive letter to a network share, so a drive root
 * can refer to files on another computer.
 * See Microsoft, WNetAddConnection2W, linked in the README.
 */
export const rootOf = <A extends Anchor>(
  path: Path<"win32", A, Endpoint<"win32">>,
): WindowsRoot<A> => pipe(path, startOf, startRoot);

/** Makes a root directory at an admitted Windows start. */
const rootAt = /* @__PURE__ */ rootIn(vocabulary);
