# Directions after 1.0

These are ideas for later releases. The first were written down on
2026-12-21 at the owner's request, and more were added on 2026-12-22 and
2026-12-23. The owner has decided on two of them: the adapters (section 6) are
the first release after 1.0, and typed URL routes (section 4) also come after
1.0. Nobody has decided on the others or scheduled them. The
[vision](../vision.md) excludes parent navigation and query strings from the
initial release.

Sections 1 to 3 are about moving through directories. What "up" means depends on
how much the program knows, so there is a section for each case.

| Section | The program knows | "Up" means |
| --- | --- | --- |
| 1, lexical | Names only | Drop the last name. If there is none, count one step up |
| 2, snapshot | A directory tree, in memory | Return to the parent, with any edits |
| 3, live | The file system, now | Whatever the operating system says |

## 1. Relative paths that can go up

A path such as `../../src/lib` goes up twice, then down through two names. Any
mix of steps up and down can be written in this form, as a number `k` of ups and
then a list of names, because going down to `s` and then up returns to the same
directory. [Research](research.md), section 2.5, has the argument for this
normal form.

Two such paths always join. If the second goes up no further than the first went
down, the ups cancel names. Otherwise the ups left over are added to the first
path's count.

With only one possible name, these paths are the structure called the bicyclic
monoid. They are not a group, because going up and then down to `a` can end in a
different directory.

We checked the 21 paths with at most two ups and at most two names, using two
possible names. Joining them is associative and has an identity. Applying two
paths in turn to a directory gave the same result as applying the joined path, in
all 3,528 cases, failures included.

So joining cannot fail. Applying a path to a directory can fail, at the root or
at a floor that the caller sets. A separate type, such as `Navigation`, would
keep the 1.0 paths as they are.

Haskell's [strong-path](https://hackage.haskell.org/package/strong-path)
(version 1.2.0.0, source read 2026-12-22) also stores a relative path as a number
of `../` and a path below it. When both paths are relative, it keeps the ups left
over. At an absolute root it ignores them, where Hodos would fail.

Symbolic links can make the result wrong. If `a/link` points at `far/deep`, the
path `a/link/..` is `a` by name, but the operating system takes it to `far` (we
saw this on macOS). The type needs a name and documentation that warn of this
difference.

## 2. A zipper over a directory snapshot

Suppose a program has read a directory tree into memory and shows one folder of
it. A zipper is that folder together with everything needed to get back to the
rest of the tree ([Huet,
1997](https://www.cs.tufts.edu/~nr/cs257/archive/gerard-huet/zipper.pdf)). For
each level it has the name taken and the other entries. The names alone give the
path from the root, so a Hodos path is a zipper without the other entries.

- `up` after `down(name)` gives back the same position, because the zipper has
  the name that was taken.
- `down` can fail, because the name may be missing.
- Moving along a relative path is a fold of `down`, so it must respect
  append: moving by `a . b` equals moving by `a`, then by `b`.
- `up` keeps the edits to the current folder. The result is a new tree,
  and comparing it with the old one gives a plan of changes to review.

A zipper could serve a file tree in a user interface, a dry run of a refactoring
or a scaffold, or a test that needs a file system without a disk.

The Haskell package
[directory-contents](https://hackage.haskell.org/package/directory-contents-0.2.0.2/docs/System-Directory-Contents-Zipper.html)
has a zipper over a directory tree. Kiselyov and Shan's [Zipper File
System](https://hackage.haskell.org/package/ZFS) builds a file server on zippers
and delimited continuations, with copy-on-write between clients.

## 3. Walking the live file system

A zipper's laws do not hold on a live file system. Another process can
rename or delete a directory between two steps, so `up` after `down` need
not return to the same place.

In the closest sound design, the program keeps each directory open on the way
down. To go up, the program drops the last open directory and never asks for
`..`, so it cannot climb above the first one. When it opens a child, it must also
refuse a symbolic link, or the link can still lead out.

Rust's [cap-std](https://github.com/cap-std/cap-std) has a directory handle that
refuses every path leading outside the directory, whether through `..`, a
symbolic link or an absolute path. Linux and FreeBSD offer the same rule in the
kernel, under the name `RESOLVE_BENEATH`.

Before any design, settle how to open the files. `node:fs` in Node 26.6.0 does
not export a function that opens a path relative to an open directory, so Hodos
would need a native module or another runtime. Code that walks the disk would be
a separate package, because the rest of Hodos never reads the disk.

## 4. Typed URL routes

The owner decided on 2026-12-22 that after 1.0 Hodos will do every job of
[@simspace/trout](https://gitlab.com/simspace-oss/trout), a library for typed URL
routes. In the owner's words, "It should do all the business functions." Hodos
need not copy trout's API or accept every input that trout accepts.

A route describes a family of URLs, such as `/users/:userId?page=2`. From the
source of version 0.0.6, read on 2026-12-22, the jobs are

- describe a route from fixed names, typed route parameters, and required or
  optional query parameters
- extend a route, and drop the query parameters that the shorter route had
- build a URL from values of the right types
- read a URL back into those values, or say why it does not match
- convert values: text, numbers, booleans, a fixed set of values, dates,
  lists, pairs, and a caller's own types
- give the pattern of a route to a router, such as `/users/:userId`
- turn a failure into text for a person.

Some of these jobs are hard:

- A query does not work like a path. Its names can repeat, and the server decides
  whether their order matters.
- A parameter's text must be a valid name, so Hodos would refuse `..` and an
  empty text. trout writes both into the URL. A route then needs a way to report
  that a value cannot be written.
- Numbers and dates have many spellings. trout reads an empty text as the
  number 0. A strict reader and a lenient one would each need a rule.

Before the design, settle what a repeated or unknown query parameter means,
whether `+` in a query is a space, whether a route specifies if the URL ends in
a slash, and how a caller supplies a conversion without a dependency on a schema
library.

## 5. The file name in Content-Disposition

A server sends the HTTP header Content-Disposition to suggest a file name for a
download. Hodos could read and write that name. The owner agreed on 2026-12-22
that this is a candidate, and that other headers are not.

The header has two forms of the name. `filename` is plain text, and `filename*`
is percent-encoded text with its character set, as in
`filename*=UTF-8''%e2%82%ac%20rates` for `€ rates`. [RFC
6266](https://www.rfc-editor.org/rfc/rfc6266.html) defines the header and [RFC
8187](https://www.rfc-editor.org/rfc/rfc8187.html) the encoding.

By RFC 6266, a program that reads the header should prefer `filename*` and treat
the name as advice, and must never let the name lead to a write outside the
allowed place. In the RFC, both `/` and `\` are separators. A Windows or URL
name cannot contain either one, and a POSIX name can contain `\`.

A program that writes the header should give a plain `filename` first, for old
programs, and then `filename*`. Not every name can be written in the plain form.

Before the design, settle which target's rules a received name must meet, whether
the stricter check for untrusted names applies, whether a folder in the name is
refused or dropped, and what to write in the plain form when the name does not
fit.

## 6. Adapters for Effect, fp-ts and neverthrow

The owner decided on 2026-12-23 that the three adapters ship together, in the
first release after 1.0. Each is an optional entry point with an optional peer
dependency, and the main entry imports none of them. The Effect adapter was part
of 1.0 until then.

- [Effect 4](https://github.com/Effect-TS/effect): functions that return its
  `Result`, schemas for paths and names, and a reducer that joins relative
  directories.
- [fp-ts](https://github.com/gcanti/fp-ts): functions that return an `Either`,
  the monoid of relative directories as a `Monoid`, and `equals` as an `Eq`.
- [neverthrow](https://github.com/supermacro/neverthrow): functions that return
  its `Result`.

The Effect adapter keeps the core's `_tag` on a failure. Settle whether the fp-ts
and neverthrow adapters keep it too, or use the public `code`. All the entry
points must share one copy of the core, because each copy has its own private
keys and would refuse paths made by another.

fp-ts finds its types through a global registry that each library adds to
(see [research](research.md), section 4). The core and the main entry point must
not add to it. Settle which types need an entry there, if any, and how a test
shows that the main entry's declarations do not mention the registry.

## 7. Smaller additions, new targets and tools

The owner likes these ideas, which date from 2026-12-22, and has not ranked them.
Each one has questions to settle before a design.

### Only the core

#### Names from an archive

An archive entry can be named `../../evil.sh`. A program that joins the name to
a folder then writes outside the folder ([Zip
Slip](https://security.snyk.io/research/zip-slip-vulnerability)). If the program
reads each entry as a relative path, Hodos refuses such a name. A link inside an
archive can still lead out, and Hodos cannot see that from the path. Settle how
to read an entry that uses `\`, which entries are folders, and whether Hodos
refuses the whole archive because of one bad entry.

#### `file://` URLs to and from native paths

Node's
[`fileURLToPath`](https://nodejs.org/api/url.html#urlfileurltopathurl-options)
decodes `%2e%2e` and then resolves the `..`, by its own documentation. Hodos
could refuse a URL that contains `%2e%2e`. A `URL` object has already resolved
such names, so the input must be text. A Windows share has more than one
spelling ([RFC 8089](https://www.rfc-editor.org/rfc/rfc8089.html), appendix
E.3). Settle which spellings Hodos reads and which one it writes.

#### PATH lists

Hodos could read and write a list such as `/usr/bin:/bin`, which is split at `:`
on POSIX and at `;` on Windows. A POSIX directory whose name has a colon [should
not be in the
list](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html),
and an empty entry means the current directory. So the writer can fail, and the
reader must refuse an empty entry or explain what it means. We do not know yet
what Windows does with quotes.

#### Names that collide

`README` and `readme` are two names to Hodos and can be one file on Windows or
macOS. A check over a list would find such pairs before anything is written.
Each file system has its own rule for case and Unicode form, so the answer can
only be "may collide". Settle which file system's rules the check follows, and
which Unicode version.

#### Length checks

Hodos could report that a name or a path is too long for a file system before
the write fails. Two short paths can make a long one, so `append` could fail if
paths had a limit. The limit therefore belongs in a separate check. Settle the
limits, their sources, and whether each counts bytes or UTF-16 units.

#### Any text as a name

A reversible escape could turn text such as `a/b: draft` into a valid name, and
back. The escape character must itself be escaped, and the result must avoid
device names and dots at the end. The result is longer than the text. The
spelling of the escapes could never change after a release.

### A new target

#### Object storage keys

An object in storage has a key such as `videos/2014/a.wmv`. [Amazon
S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html) does
not have folders and only infers them from `/`. A key may contain any UTF-8
character and some uses of `../`, up to a limit of 1,024 bytes, so the rules
that Hodos has now would refuse some keys that exist. Settle whether to follow
one service or a common part of several.

#### JSON Pointer

A JSON Pointer is a path into a JSON document, such as `/a~1b` ([RFC
6901](https://www.rfc-editor.org/rfc/rfc6901.html)). Hodos could split, escape
and append these paths as it does now. The rules for names would differ: every
text is a valid name, the empty one and `..` included, and there are no files or
directories. Settle whether a target may lack an endpoint.

### More from the compiler

#### Literals checked by the compiler

`posix.literal("src/lib")` would fail to compile if the text were wrong, and
need no result. TypeScript's template types can refuse a slash, as trout does.
If the types checked every rule, each rule would be written twice, and Hodos
keeps each rule in one place. Settle which rules the types check, and what
happens to the rest at runtime.

#### Which directory a relative path starts from

A path could have a type that means "relative to the project root", so that
joining it to another folder does not compile. Haskell's `strong-path` does
this. The name of the starting place exists only in the types, so when a path is
read from text, Hodos has to trust the caller about where the path starts. Every
path type would gain a parameter, and `append` would have to pass it on. Settle
whether a caller who does not need the parameter ever sees it.

### Another tool's interface

#### Standard Schema

Standard Schema is an [interface](https://standardschema.dev/) that validation
libraries share, so that a tool can accept any of them. If Hodos implemented the
interface, such a tool could accept a Hodos path. The interface is a set of
types that may be copied, without a dependency. In Standard Schema a failure is
a list of issues, each with a message for a person, and Hodos errors have no
message. Settle who writes the messages, and what the input to a path schema is,
since a reader also needs an anchor and an endpoint.

#### Generators for fast-check

A separate package could generate valid paths for a user's own property tests.
The tests of Hodos already have such generators. Settle whether they are ready
to be public, since changing one changes other people's tests.

#### A lint rule

A lint rule could report paths joined as strings, such as `dir + "/" + name`. A
rule that reads only syntax cannot tell a path from other text with a slash.
Settle whether it may use type information, and how many false reports are
acceptable.

## Smaller candidates

- `stripPrefix` and `relativeTo`, the partial inverse of append. See "Paths
  below other paths".
- A `.pipe()` method on paths, as in
  `root.pipe(append(tenant), append(filename))`. The owner asked on 2026-12-21
  to consider it later. It does not need a dependency or an import of a `pipe`
  function. It would be the first public method on a path value, so settle what
  it means for opaque values, equality and the Effect adapter, where Effect's
  `Pipeable` is the interface to match.
- A total order that agrees with equality, for deterministic listings.
- "Is inside", by name only, and the longest common directory of two paths
  under one root. See "Paths below other paths".
- A reader that reports every bad segment instead of the first. See "Every
  bad name at once".

## Abstractions that would help the design

These ideas come from algebra. We would use each one to answer a question of
design or to find laws to test. None of them has to appear as a name in the
public API. The owner asked for this list on 2026-12-23.

### Paths below other paths

Directory `a` is above path `b` when `b` is `a` with a relative path appended.
Under one root this is a partial order, and any two directories have a longest
common directory, which is their greatest lower bound (a meet-semilattice). The
order is not a lattice, because two directories side by side have nothing below
both. Two roots have nothing in common, so across roots the answer is absent.

"Is inside", `stripPrefix` and the longest common directory are three views of
this one order. Design them together, so that they cannot disagree:

- `b` is inside `a` exactly when `stripPrefix` succeeds.
- Appending what `stripPrefix` gives to `a` gives `b` back.
- `a` is above `b` exactly when their longest common directory is `a`.

These answers come from names only, so a symbolic link can still lead out.

### `parse` and `render` as a prism

A reader that can fail and a writer that cannot, taken together, are called a
prism if they obey two laws. Reading what was written gives the value back, and
any text that can be read is exactly what the writer would write. The strict
`parse` and `render` satisfy both for a fixed anchor and endpoint.
`parseLenient` breaks the second, since it accepts several spellings. The fp-ts
adapter could offer a `Prism` for users of
[monocle-ts](https://github.com/gcanti/monocle-ts). Settle whether that is worth
another optional dependency, or only an example in the documentation.

### Every bad name at once

A `Result` that stops at the first failure is a monad. One that collects
failures is only an applicative, usually called a validation, because a later
step cannot run on a value that is missing. The names of a path do not depend on
each other, so their faults can be collected. The reader would still stop at the
first fault in the root, the anchor or the endpoint. Settle the shape of the
list of faults, and whether a caller asks for the list with another function or
an option.

### Considered and left out

- State: a reader passes on the remaining text once, so there is no chain.
- Reader: `append(child)` is already a function that takes a base, as an fp-ts
  `Reader` is. An application's layout, with one root and many paths under it,
  would make a good example in the documentation of the adapters.
- Foldable and Traversable: a path contains names and no other type, so it cannot
  be an instance. `segmentsOf` gives an array, which can be folded.
- Magma: relative directories are already a monoid, and every monoid is a magma
  with further laws.
- Ring: a ring needs an addition that can be undone, and paths have none. Sets
  of relative directories, with union and append, form a semiring. That matters
  only if Hodos describes many paths at once, as a glob does.

## Suggested order

This order is from 2026-12-21 and covers sections 1 to 3 and the smaller
candidates. The work added on 2026-12-22 has no order yet.

1. `stripPrefix`, since the tests will already have it.
2. Paths that go up (section 1), which can reuse the 1.0 algebra.
3. The zipper (section 2), which no other candidate resembles. It could be its
   own package on top of Hodos.
4. Walking the live file system (section 3), once we know how to open a file
   relative to an open directory.
