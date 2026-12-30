# A stricter check for names that come from strangers

This is the design for [A04](2026-12-23-a04-upload-segment-task.md). A caller chooses this check for names that someone else picked, such as the name of an uploaded file. Ordinary admission stays as it is.

The coordinator tested the rules against brute force on 2026-12-23, found four holes in the first version, and tried the corrected rules in the library's own source. The section "What was tried" has the results.

> Changed on 2026-12-26, for 1.1.0. Several names that this page lists as accepted are now refused, because an older Windows program can turn them into a path or a hidden name. Examples are `a∶b` with U+2236, `C：a.txt` with a fullwidth colon and `…and more.txt`. The rows of that day in [Research](../research.md), under "Later decisions", have the rules.

## What it is

Each target has `uploadSegment`, which returns the ordinary `Segment` of that target or throws, and `safeUploadSegment`, which returns a `SafeResult`. The first rule that a name breaks gives the reason. It never changes the text. A check that repaired a name would hide what was sent and could turn two names into one.

The same rules apply on all three targets, because an upload is often stored on one system and opened on another. A name that passes is therefore a valid Windows name everywhere.

It checks one name and not a whole path. For the entries of an archive, a caller reads the relative path first and then checks each name of it.

## The rules, in order

| Rule | What it refuses | Why | Who pays |
| --- | --- | --- | --- |
| 1. Length | more than 255 bytes in UTF-8 | file systems stop there, and rule 9 is slow on long text (see below) | long names in scripts that need three bytes for each letter |
| 2. Windows rules | everything that `win32.segment` refuses | devices, streams, removed endings, wildcards | `10:30 notes.txt`, `aux.pdf` and `Qui est là ?.txt` are refused |
| 3. Control characters | U+007F to U+009F, U+2028 and U+2029, besides the ones in rule 2 | U+009B alone can start a terminal command, and the last two break lines | nobody known |
| 4. Direction marks | the 12 characters with the Unicode property `Bidi_Control` | with U+202E after the `a`, the name `agpj.exe` can look as if it ends in `.jpg` | Arabic and Hebrew names with a U+200F mark inside. The letters themselves pass |
| 5. Invisible characters | characters with the property `Default_Ignorable_Code_Point`, except where a script or an emoji needs them (see below) | U+200C inside `.git` was an attack on Git | see below |
| 6. Private characters | private use characters and noncharacters | Cygwin stores a refused colon as U+F03A, so the character stands for the colon there | the Apple logo, and old fonts with their own Chinese characters |
| 7. Look-alikes, by table | U+2044, U+2215 and U+2216, and the yen and won signs U+00A5, U+20A9, U+FFE5 and U+FFE6 | Windows can turn them into `/` or `\` for an older program. NFKC leaves the first five alone, and makes the fullwidth yen and won signs ordinary ones | names with a yen or won sign, such as `請求¥5000.pdf` |
| 8. Escaped characters | an escape, written with `%` or U+066A, of a dot, a separator, a colon, a control character, `%` itself, a digit or a letter from A to F. Also `%c0`, `%c1`, `%e0%80` to `%e0%9f`, the longer forms that [D01](2026-12-25-d01-defects-task.md) added in 1.0.1, and `%u` with four hexadecimal digits | however often a server decodes such escapes, no separator, colon, ASCII control character or new dot comes out | a name that was escaped before it was sent, such as `50%25%20off.pdf`, and `5%10 net.txt`. `My%20File.pdf` and `50% off.pdf` pass |
| 9. Look-alikes, by NFKC | a name whose NFKC form holds `/`, `\` or an escape of rule 8, or is dots with nothing but dots and spaces after them, or whose first character becomes one dot | another program may normalize the name after the check, and then read a folder or a dot name | the seven characters below, and a name that is only `…` |
| 10. First character | a dot, a hyphen or any other dash, `~` or a space | options, home folders, and hidden names such as `.git`, `.htaccess`, `.env` and `..namedfork` | `.gitignore`, `– notes.txt` and Word's lock files `~$report.docx` |
| 11. Windows short names | at most eight characters before the ending, with `~` and digits at the end of that part, such as `PROGRA~1` or `GIT~1.TXT` | Windows can take it for another file | `file~1.txt`. `final report~2.docx` passes |

Three rules in exact terms, as the trial has them:

- Rule 8 has one pattern, and rule 9 looks for the same one in the NFKC form. No other rule looks at the NFKC form. An ordinary dot at the start is left to rule 10, so `.htaccess` gives `LeadingCharacter`.
- Rule 10: the dot is U+002E, the space is U+0020, and a dash is a character with the property `Dash_Punctuation`, or U+2212, the minus sign. A no-break space at the start passes.
- Rule 11: the part before the ending is everything before the first dot. It has at most eight characters (an emoji is one), and ends in `~` and digits. A name with two dots, such as `FILE~1.tar.gz`, or with an ending of more than three characters is no short name, and passes.

Rule 10 refuses every leading dot. A list of dangerous names would never be complete, and OWASP also advises restricting leading periods, hyphens and spaces.

## Scripts and emoji that need invisible characters

Persian needs U+200C, and several Indic scripts need U+200C or U+200D. Refusing them would make correct spelling impossible. Rule 5 allows them only between two characters of the same group of scripts: Arabic, Syriac, N'Ko, Mongolian, Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam and Sinhala. A character belongs to a script if its `Script_Extensions` name it. In an emoji, U+200D may stand between two characters with the property `Extended_Pictographic`, with U+FE0F or a skin color after the first. U+FE0F may stand after such a character, and between a digit or `#` and U+20E3. UTS 39 section 3.1.1 describes a narrower rule. It needs the property `Joining_Type`, which JavaScript patterns do not offer, so following it exactly would mean shipping a Unicode table.

| Name | Result |
| --- | --- |
| Persian with U+200C between letters | passes |
| Persian with U+200C just before `.pdf` | refused, although some people write it |
| Hindi or another Indic script with U+200C or U+200D between letters | passes |
| Malayalam in the old spelling that ends in U+200D | refused at the end of a word, passes inside one |
| Arabic and Hebrew letters and vowel points, Tamil, Thai, Khmer | passes |
| Emoji joined with U+200D, skin colors, the rainbow flag, a heart with U+FE0F, the keycap of a digit or of `#` | passes |
| The flag of England, and others made the same way | refused, because they are written with invisible tag letters |
| Japanese names with a variant selector (U+E0100 and up) | refused. The plain character passes |
| `Screenshot 2026-01-02 at 3.04.05 PM.png` from a Mac, with U+202F | passes, because that character is a space and is visible |

What stays open: two Persian names can differ only by a joiner that does not show.

## What the look-alike rules refuse

NFKC is a Unicode operation that replaces a character by a plainer one with the same meaning, such as a fullwidth `Ａ` by `A`. Rule 9 applies it to a copy, checks the copy and throws the copy away.

The owner decided that a look-alike is refused only if it can become a folder separator or a dot name. So `これは何？.txt` and `議事録：最終.docx` pass, although NFKC turns `？` and `：` into characters that Windows refuses. Such a name can fail to open in a program that normalizes it. It cannot lead to another folder.

In Unicode 17, seven characters have a separator in their NFKC form: U+FF0F and U+FF3C (fullwidth `/` and `\`), U+FE68 (small `\`), and the signs U+2100, U+2101, U+2105 and U+2106, which become `a/c`, `a/s`, `c/o` and `c/u`. Seven become dots only: U+2024, U+2025, U+2026, U+FE19, U+FE30, U+FE52 and U+FF0E. Two U+FF0E, or one U+2025, are the name `..`.

What follows from the owner's rule:

| Name | NFKC form | Result |
| --- | --- | --- |
| `a∶b` with U+2236 | unchanged, and a colon on an older Windows program | passes. A colon is no separator, so U+2236 is not in the table of rule 7 |
| `ＣＯＮ.txt` in fullwidth letters | `CON.txt` | passes. It is a device name only after a change, and no folder |
| `wait…` | `wait...` | passes |
| `…` alone, `．．`, `‥` | only dots | refused, as a dot name |
| `‥` and a no-break space | `.. `, and Windows drops the last space | refused, as a dot name |
| `a％2fb` with a fullwidth percent sign | `a%2fb` | refused, because decoding gives a separator |

NFKC alone is not enough, which is why rule 7 exists. NFKC keeps U+2215, but the Windows table for code page 1252 turns it into `/`. Rule 7 leaves out U+00B4, an acute accent, which becomes a slash on the Greek code page only.

`½` passes, because refusing it would refuse `1½ cups.txt`. NFKC writes it as `1⁄2` with U+2044, and Windows can then turn that into `1/2`. This takes two programs, one after the other. The documentation says so.

## The limit on length

The limit is 255 bytes in UTF-8, and it is checked before anything else. NFKC takes quadratic time on a long run of accents: 80,000 of them took 2 seconds. The other rules must not run on a text that is too long. A list of rules of which all run and the first fault counts, as `firstFault` has it, is not enough.

- Linux file systems such as ext4 count bytes, and stop at 255.
- NTFS, exFAT and FAT32 count 255 characters in UTF-16 units.
- A text never has more UTF-16 units than UTF-8 bytes. One limit in bytes is therefore safe for both.

The cost depends on the script. Latin letters without accents get 255, Arabic about 127, and Hindi, Thai, Chinese and Japanese 85. A limit in characters would be fairer, but it would admit names that Linux cannot store.

The limit leaves no room for an ending that the caller adds, such as `.part`. A caller that adds one must check the final name again. Some file systems allow less than 255, and Hodos cannot know that. For macOS no official page was found. An account of APFS says that 255 is the limit in practice.

## How it reports a failure

A new union type holds the reasons. It contains every reason of `InvalidSegment<"win32">` unchanged, and adds these.

| Tag, and `code` in public | Fields | Rule |
| --- | --- | --- |
| `NameTooLong` | `bytes` | 1 |
| `ForbiddenCharacter` (exists) | `index` | 2 and 3 |
| `DirectionMark` | `index` | 4 |
| `InvisibleCharacter` | `index` | 5 |
| `PrivateCharacter` | `index` | 6 |
| `LookAlike` | `index` | 7 |
| `LookAlikeName` | none | 9 |
| `EscapedCharacter` | `index` | 8 |
| `LeadingCharacter` | none | 10 |
| `ShortName` | none | 11 |

Each index counts UTF-16 units of the text that was given. `LookAlikeName` has no index, because positions move under NFKC. No reason contains the text, except for the fixed words `.` and `..` of `DotSegment`, as in the rest of the library. The new reasons do not join `InvalidSegment`, so no existing `switch` over that type changes.

## Where it lives

- Domain holds the rules, in one new module, and the reasons in another, because they decide what is admitted. The check runs the Windows rules through the function that `win32.segment` uses.
- `refuseMatch` and the sealing half of `admit` are typed for `InvalidSegment` today. They need a type parameter for the reason. Their behavior stays the same.
- `src/format/public-failure.ts` gives each reason its `code`.
- The facade has the pair on each target. The type `InvalidUploadSegment` is exported.
- It is pure and total. `normalize` and the Unicode properties come from the JavaScript engine, so an engine with an older Unicode can answer differently for a new character. No rule refuses unassigned characters, because a new emoji would then fail on an older engine.
- The core has no `TextEncoder`. The length can be counted from the UTF-16 units: one byte below U+0080, two below U+0800, two for each half of a surrogate pair, also when it stands alone, and three for the rest.
- A bundle that uses neither function stays the same size. One that prints a whole namespace, such as `posix`, now holds the Windows rules, because the check uses them.

## How to test it

`test/facade/attacks.ts` is the table. Each name row gets a fourth answer, for this check. The rows in [the list of names](2026-12-23-a04-names.md) are a second table, and each has its exact answer.

## What it still does not stop

These 23 of the 119 attack names pass.

| Attack | Names | What protects the caller |
| --- | --- | --- |
| Letter case and Unicode form | `é` in both forms, `straße`, the kelvin sign, the long s | create a file so that an existing one is an error |
| Letters from another script | a Cyrillic `а` in `paypal` | show who sent it. Refusing mixed scripts would refuse ordinary names in Russian or Japanese with Latin words |
| Commands in a shell | `$HOME`, `%TEMP%`, `$(id)`, a command in backquotes, `a;id`, `[a-z]` | pass arguments as a list. Refusing the characters would refuse `Q&A (John's) $5.pdf` |
| Look-alikes that lead to no folder | a fullwidth colon and quotation mark, U+2236, the fullwidth device `ＮＵＬ`, and U+00A0 inside a name | nothing is needed, unless a program normalizes the name. Then check the name that it makes |
| Names that a program treats specially | `web.config`, `WEB-INF`, `__proto__`, `constructor`, `$MFT`, and `IPC$`, which is harmless as a file | store uploads in a folder of their own, under a name that you generate, and never use a name as a key of an object |

Escapes of characters outside ASCII pass. `a%C2%9Bb` decodes to a name with U+009B, and `a%EF%BC%8Fb` to one with a fullwidth slash, which NFKC then turns into `/`. Refusing such escapes would refuse `%E0%A4%95.pdf` and every other escaped name that is not English. A program that decodes a name has a new name, and must check it again.

It also cannot see links, a file exchanged after the check, dangerous contents, a dangerous ending such as `.php` or `.exe`, or a second upload with the same name. The safest use is to store a file under a generated name and to keep the checked name only for display.

## Decided by the owner on 2026-12-22

- The function is `uploadSegment` and the failure type `InvalidUploadSegment`.
- Fullwidth `？`, `：` and their kind are allowed. A look-alike is refused only if it can become a folder separator or a dot name.
- The yen and won signs are refused, and so is every leading dot.
- The limit is 255 bytes in UTF-8, fixed.
- A checked name has no type of its own in 1.0, and Japanese variant selectors are refused in 1.0.

## Decided by the owner on 2026-12-23

- A name is refused if its first character becomes one dot by NFKC: U+2024, U+FE52 or U+FF0E. A name such as `…and more.txt` passes.
- A name with an escaped `%`, digit or letter from A to F is refused, so that no number of decodings makes an accepted name dangerous. `50%25%20off.pdf` pays for it.

## What was tried

- Brute force: every Unicode character in six positions and every short string over 14 dangerous pieces, 6.7 million texts, through the four normal forms, 15 Windows code pages and up to three decodings, two steps in a row. No accepted name gave a dot name. The separators that came out were from U+00B4 and U+1FFD on the Greek page, and from `½` and its kind in two steps. Some signs, such as `¶`, become control characters on the Thai page.
- Decoding until nothing changes, on every string of up to six of nine characters: no accepted name of 597,870 became dangerous. The argument: one decoding can make a new escape only from a decoded `%` or hexadecimal digit, and those escapes are refused.
- A trial in the library's source passed the lint, layer, recursion and type gates. It agreed with the measuring aid on 3.5 million texts for each target. 800,000 accents took 2 ms.
- Minified, `posix.uploadSegment` alone is 5,147 bytes. The whole library grows from 11,244 to 14,120. `posix.parse` and `win32.segment` keep their size.
- 59 changes to the rules, one at a time. 56 changed the answer of a row in the two tables. The other three swap parts of rule 9 with each other or with rule 10, and no text can show that.

These checks are bounded, and are no proof. They used Node 26.6.0 with Unicode 17.

## Sources

- UTS 39, Unicode Security Mechanisms: <https://www.unicode.org/reports/tr39/>
- UAX 31, on joiners and invisible characters: <https://www.unicode.org/reports/tr31/>
- UAX 9, on direction: <https://www.unicode.org/reports/tr9/>
- UAX 15, on NFKC: <https://www.unicode.org/reports/tr15/>
- UTS 51, on joined emoji: <https://www.unicode.org/reports/tr51/>
- The Windows code page tables: <https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WindowsBestFit/>
- An attack that uses them: <https://devco.re/blog/2025/01/09/worstfit-unveiling-hidden-transformers-in-windows-ansi/>
- OWASP, File Upload Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html>
- Cygwin, special names: <https://cygwin.com/cygwin-ug-net/using-specialnames.html>
- Windows file systems and their limits: <https://learn.microsoft.com/en-us/windows/win32/fileio/filesystem-functionality-comparison>
- ext4 directory entries: <https://docs.kernel.org/filesystems/ext4/directory.html>
- APFS names: <https://eclecticlight.co/2024/03/25/apfs-directories-and-names/>
- Windows short names, for the form of eight characters and three: <https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file>

The coordinator opened each of these on 2026-12-23 and found the statement that it is cited for.
