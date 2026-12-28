# What Windows did with 498 names

Windows created 405 of the 406 names that Hodos accepted in this trial, exactly
as written. It refused the other one, which has 300 characters.

We tried 498 names on two versions of Windows on 2026-12-23, to compare what
Hodos accepts with what Windows does. [GitHub run
51379301809](https://github.com/Ethan826/hodos/actions/runs/51379301809) tested
NTFS on Windows Server 2025 (10.0.26100, `windows-2025`) and Windows 11 on ARM
(10.0.26200, `windows-11-arm`), with Node 26.6.0 and PowerShell 7.6.11. Each
name was created by its full path in a new directory, as a file and as a
directory, through .NET and through Node, so there were four calls for each
name. Both machines gave the same results for all 498 names.

For each of the 405 names, all four calls succeeded, Node listed the name
exactly as requested, and `Path.GetFullPath` kept its spelling.

The trial does not show why Windows refused the name with 300 characters,
because it is over the limit for one name and also over the limit for a whole
path. Hodos accepts such a name because it does not check the length limits of a
file system.

## The names that Hodos refuses

The [trial table](plans/2026-12-23-w02-trial-results.md) lists each of the 92
refused names, with the error from each call and what Node listed after that
call. Here the names are grouped by what happened:

| Names | What happened on the two versions | Why Hodos refuses them |
| --- | --- | --- |
| `.`, `..`, `../x`, `..\x`, `a\..\..\b`, empty name | Some calls reported success, but the listing had no entry. | A name must stand for one child of the folder, so `..` and an empty name are refused. |
| `a.php.`, `a.php `, `a.php. . `, `static..`, `a.`, `a ` | .NET listed the shortened name. Node listed the requested name. | With a dot or a space at the end, a program can open a file with another name. |
| `...`, `....`, `.. `, `. .` | Node created and listed these as requested. In .NET, creating a file failed, and creating a directory reported success with no new entry. | Dots and spaces at the end can lead to another location. |
| U+0000 to U+001F, forbidden punctuation, `C:` | Every call refused these names. | Windows does not allow these characters in a name, and the colon is one of them. |
| `a/b`, `a\b` | In .NET, creating a directory reported success and listed `a`. The other calls refused the names. | A separator starts another name. |
| `C:x`, `a.txt:b`, `a.php::$DATA`, `javascript:alert(1)`, `a:b` | The file calls reported success and listed what comes before the colon. The directory calls refused the names. | A colon can start the name of an alternate data stream, a second set of contents in the same file. |
| `.git::$INDEX_ALLOCATION`, `admin:$I30:$INDEX_ALLOCATION` | Both file calls refused them, though Node's left a directory in the listing. Both directory calls listed a directory named by what comes before the colon. | A colon can start the name of a directory's index stream. |
| `NUL`, `NUL:` | In .NET, creating a file reported success and listed nothing, and creating a directory was refused. Node created and listed `NUL`, and refused `NUL:`. | When a program uses the name of a device, Windows can send the operation to the device. |
| `nul.txt`, `NUL.txt`, `NUL .txt`, `CON`, `CONIN$`, `conout$`, `CONOUT$`, `PRN`, `aux.h`, `COM1`, `COM¹`, `lpt9.log`, `LPT²` | All four calls created and listed the names as requested. | Microsoft reserves the names of devices, with an extension too, and Hodos keeps that rule. |
| Half of a UTF-16 surrogate pair | The calls reported success. .NET listed the original UTF-16 units for the names it had created. Node listed U+FFFD, the replacement character, three times for each half created through .NET and once for each half created through Node. | A name must consist of whole Unicode characters (scalar values), so that no character is lost when the name is written in another encoding. |
| `:$i30:$bitmap` | Every call refused it. | This is an internal attribute of NTFS. On a Windows without the 2021 correction, using the name could mark a disk as damaged, so the repeat test leaves it out. |

Hodos keeps refusing the names of devices, with or without an extension, as the
owner decided on 2026-12-23. Microsoft's [Naming Files, Paths, and
Namespaces](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file),
read on the same day, still says to avoid the names of devices, and that
`NUL.txt` is equivalent to `NUL`. The two tested versions created `NUL.txt`,
`CON`, and `COM1` as ordinary files by full path, but `NUL` alone was still the
device through .NET.

Hodos refuses a device name with an extension, such as `nul.txt`, because the
same name can be a file on one version of Windows and a device on another.
Before Windows 11, .NET's `Path.GetFullPath` read any path that begins with the
name of a device as that device, so `CON.TXT` became `\\.\CON`. Microsoft's
page on [file path
formats](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats)
says so, and adds that Windows 11 no longer does this. A comment in [Go's source
code](https://github.com/golang/go/blob/go1.27.5/src/internal/filepathlite/path_windows.go)
also gives Windows 11 as the version that stopped reserving such names. We read
both on 2026-12-27, and neither mentions Windows Server. Windows Server 2025
created `nul.txt` by its full path in our trial, as Windows 11 did. We have not
tried an older version.

## How Windows read the paths

Windows read the paths that Hodos writes as we meant them. Through .NET and
Node, we opened one file on C: and one on D:, by the path for the drive and by
the path for `\\localhost\C$` or `\\localhost\D$`, and `Path.GetFullPath` left
all four paths unchanged. Hodos refuses `C:docs` and `\docs`, which led to
different places when the current directory changed.

In [run
51378919084](https://github.com/Ethan826/hodos/actions/runs/51378919084), the
path of the temporary directory contained the short name `RUNNER~1`.
`Path.GetFullPath` wrote that name out as `runneradmin`. Hodos accepts a short
name and keeps its spelling.

## Running the test again

`bun run check:windows` repeats the trial on the two Windows machines of GitHub
Actions, for every pull request. It tries the names from the known attacks, a
fixed list of edge cases and 300 names generated from a seed, in directories of
their own. For each name it compares the UTF-16 units that Windows returned,
whether the entry is a file or a directory, whether the call succeeded, and the
contents of the file. For the entries that .NET created, the test compares Node's listing with the one
from the trial, and checks .NET's own listing too.

The test also reads two files, made without Hodos, through the paths that Hodos
writes for a drive and for a local administrative share, and it compares the
results of `Path.GetFullPath` under different current directories and drives.

The trial made each name by its full path, and Windows made `CON` and `COM1` that
way as ordinary files. So the test now also asks Windows about names without a
folder in front of them. It gives 11 such names, among them `NUL`, `COM0`, and
`report`, to `Path.GetFullPath`, which opens nothing. For a device, Windows gives
a path that starts with `\\.\`, such as `\\.\NUL`. For another name it gives a
path in the current directory. The test fails if Hodos accepts a name that leads
to a device, or if `NUL` does not lead to one.

On 2026-12-26, both versions of Windows treated `COM0`, `LPT0`, `CLOCK$`, and
`conın$`, which has a dotless i, as ordinary names ([run
51998200929](https://github.com/Ethan826/hodos/actions/runs/51998200929)). Hodos
accepts all four.

`bun run check:windows` also asks Windows how it converts names for older
programs. Each of these programs uses a code page, a character set that Windows
identifies by a number, such as 1253 for Greek. When a code page lacks a
character of the name, Windows can write a similar one. The test converts every
character from U+0080 to U+FFFF, except the halves of surrogate pairs, which are
not characters by themselves. On GitHub's Windows machines, 137 code pages lack
some characters, and the test uses all of these pages. It fails in two cases:

- The characters that become `/`, `\`, `.`, or `:` differ from the list in
  `test/facade/code-pages.fixtures.ts`.
- The characters that become `~`, `-`, `%`, a hexadecimal digit, or `u` differ from
  the list in `tools/gates/code-page-signs.txt`. The `u` matters because some
  programs also decode escapes such as `%u002f`.

Two more tests use these lists and run on any system.
`test/facade/upload-converted.test.ts` converts names of a few characters, and
fails if `uploadSegment` accepts one that would lead out of the upload folder.
`tools/gates/upload-chains.test.ts` builds tens of thousands of names from the
second list, and takes each one that `uploadSegment` accepts through three steps
that different programs could do one after the other. The first is Unicode
normalization, which can turn `～` into `~`. The second is the conversion to a code
page, and in the third step the escapes are decoded. The test fails if a name becomes unsafe
on the way.

We recorded the second list on 2026-12-27. Windows Server 2025 and Windows 11 on
ARM gave the same answers ([run
52062204432](https://github.com/Ethan826/hodos/actions/runs/52062204432)). For
example, `ƒ` becomes `f` on 22 of the code pages, and `～` becomes `~` on 65.

For the name with 300 characters, .NET returned `IOException` for a file and for
a directory. Node returned `ENOENT` for a file and `EINVAL` for a directory.
Nothing was listed after any of the four calls. The only name that the test
leaves out is `:$i30:$bitmap`, because of the risk to the disk.

On 2026-12-23, Windows Server 2025 (10.0.26100) and Windows 11 on ARM
(10.0.26200), with Node 26.6.0 and PowerShell 7.6.11, each passed all 2,984
tests, with none skipped, in [run
51390552215](https://github.com/Ethan826/hodos/actions/runs/51390552215).

The results apply only to the .NET and Node calls that we made, and to what
those calls returned or listed. We did not test other file systems, Explorer,
cmd, older versions of Windows, or other servers.
