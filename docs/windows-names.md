# Windows filesystem observations

On 2026-12-23, [GitHub run 51379301809](https://github.com/Ethan826/hodos/actions/runs/51379301809)
tested NTFS on Windows Server 2025 (10.0.26100, `windows-2025`) and Windows 11
on ARM (10.0.26200, `windows-11-arm`), with Node 26.6.0 and PowerShell 7.6.11.
Both runners returned the same results for the 498 names. Each was tried by
full path in a fresh directory as a file and as a directory, using .NET
and Node.

Of 406 names that Hodos admits, 405 received success from all four
creation calls and Node listed them exactly as requested.
`Path.GetFullPath` preserved their spelling.
The 300-character name was refused by Windows. It exceeded both the
single-name and whole-path limits, so the trial could not distinguish
which limit caused the refusal. Hodos admits lexical names independently
of the filesystem's length limits.

## Refused names

The [trial table](plans/2026-12-23-w02-trial-results.md) records each of the
92 refused names, the error reported by each creation call, and the listing
returned by Node for both creation APIs. The reasons for keeping Hodos's
refusals are grouped below.

| Names | Observations on the two tested versions | Reason Hodos refuses |
| --- | --- | --- |
| `.`, `..`, `../x`, `..\x`, `a\..\..\b`, empty name | Some calls reported success without an entry in the listing. | A name must represent one child, without traversal or an empty component. |
| `a.php.`, `a.php `, `a.php. . `, `static..`, `a.`, `a ` | .NET listed the shortened name. Node listed the requested name. | A final dot or space can change the name that a program opens. |
| `...`, `....`, `.. `, `. .` | Node created and listed these as requested. .NET file creation failed and directory creation reported success with no new entry. | Final dots and spaces can resolve to another location. |
| U+0000–U+001F, forbidden punctuation, `C:` | The calls refused these names. | Windows name syntax excludes these characters, including the colon. |
| `a/b`, `a\b` | .NET directory creation returned success and listed `a`. The other calls refused them. | A separator introduces another path component. |
| `C:x`, `a.txt:b`, `a.php::$DATA`, `javascript:alert(1)`, `a:b` | File calls reported success and listed the part before the colon. Directory calls refused them. | A colon can introduce an alternate data stream, a separate data attribute of a file. |
| `.git::$INDEX_ALLOCATION`, `admin:$I30:$INDEX_ALLOCATION` | .NET file creation refused them. Node file creation refused them and listed a directory. Both directory calls listed a directory with the part before the colon. | A colon can designate a directory index stream. |
| `NUL`, `NUL:` | .NET file creation reported success with nothing listed. .NET directory creation refused both. Node created and listed `NUL`, and refused `NUL:`. | A device name can direct an operation to a device. |
| `nul.txt`, `NUL.txt`, `NUL .txt`, `CON`, `CONIN$`, `conout$`, `CONOUT$`, `PRN`, `aux.h`, `COM1`, `COM¹`, `lpt9.log`, `LPT²` | All four calls created and listed the names as requested. | Microsoft reserves device names, including with an extension. Hodos retains that rule. |
| Lone UTF-16 surrogate halves | The calls reported success. .NET's own listing of its creations returned the original UTF-16 units. Node's listing returned three replacement characters U+FFFD for each half created through .NET and one for each half created through Node. | A name must consist of Unicode scalar values, so it can be represented without losing characters. |
| `:$i30:$bitmap` | The trial calls refused it. | This is an NTFS internal attribute. The repeat test excludes this name alone because Windows without the 2021 correction could mark a disk as damaged. |

Microsoft's [Naming Files, Paths, and Namespaces](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file),
consulted on 2026-12-23, still instructs callers to avoid device names and
says `NUL.txt` is equivalent to `NUL`. Although the two tested versions
created `NUL.txt`, `CON` and `COM1` as ordinary files by full path, the
owner decided on 2026-12-23 to retain the refusal. `NUL` alone still behaved
as the device through .NET.

## Path spelling and current directory

The trial read a file through rendered drive paths on C: and D: and through
`\\localhost\C$` and `\\localhost\D$` using both .NET and Node.
`Path.GetFullPath` returned the same four texts. `C:docs` and `\docs`
resolved differently when the current directory changed.

In [run 51378919084](https://github.com/Ethan826/hodos/actions/runs/51378919084),
the temporary directory path contained the existing short name `RUNNER~1`.
`Path.GetFullPath` wrote it out as `runneradmin`. Hodos admits a short name
and preserves its spelling.

## Repeatable check

`bun run check:windows` exercises the A01 attack-name table, fixed edge
cases and 300 seeded generated names on the two Windows runners. It uses
isolated directories, compares the returned UTF-16 units, entry kind,
operation outcome and file content. It compares Node's listing of the .NET
creations with the trial, and checks .NET's own listing too. It reads two
independently made files through rendered drive and local
administrative-share paths. It also compares `Path.GetFullPath` results
under different current directories and drives. For the 300-character
name, .NET returned `IOException` for
both file and directory creation, and Node returned `ENOENT` for file
creation and `EINVAL` for directory creation. All four listings were empty.
The sole safety exclusion is `:$i30:$bitmap`.

On 2026-12-23, Windows Server 2025 (10.0.26100) and Windows 11 on ARM
(10.0.26200), with Node 26.6.0 and PowerShell 7.6.11, each passed all
2,984 tests with none failed or skipped in
[run 51390552215](https://github.com/Ethan826/hodos/actions/runs/51390552215).

These tests report the behavior of the .NET and Node calls and their
returned listings. Their scope excludes other filesystems, Explorer,
cmd, older versions, other servers, and device names supplied without a
preceding folder.
