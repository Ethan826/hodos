# Directions after 1.0

Status: ideas, recorded 2026-12-21 at the owner's request, with more added on
2026-12-22 and 2026-12-23. The owner has decided that sections 4 and 6 follow
1.0, and that section 6 is the first release after it. Everything else is a
candidate and is not scheduled. The
[vision](../vision.md) excludes parent navigation and query strings from the
initial release.

Sections 1 to 3 are about moving through directories.
Three layers are worth keeping apart. Each needs facts the one before it
does not have.

| Layer | Knows | "Up" means |
| --- | --- | --- |
| Lexical | Names only | Drop the last name, or remember that one is owed |
| Snapshot | A tree held in memory | Return to the parent, with any edits |
| Live | The file system, now | Whatever the operating system says |

## 1. Relative paths that can go up

Add one symbol, `up`, with the single equation "down to `s`, then up, is
nothing". Every such path has one normal form: go up `k` times, then down a
list of names. Two compose without failing:

- If the second goes up no further than the first went down, cancel.
- Otherwise the ups left over are added to the first path's count.

With one possible name this is the bicyclic monoid. It is not a group: up
then down to `a` is not nothing. [Research](research.md), section 2.5, has
the argument for the normal form.

Checked on 21 elements (up to two ups, and up to two names from two):
composition is associative with an identity. Applying two paths in turn to
a directory gave the same result as applying their composition, in all
3,528 cases, failures included.

So composing stays total, and only applying a path to a directory can fail,
at the root or at a floor the caller sets. A separate type, such as
`Navigation`, would keep the 1.0 paths as they are.

Prior art: Haskell's
[strong-path](https://hackage.haskell.org/package/strong-path) (version
1.2.0.0, source read 2026-12-22) stores a relative path as a number of `../`
and a path below it, which is this normal form. It keeps the ups left over
when both paths are relative. At an absolute root it ignores them, where this
section would fail.

The catch is symbolic links. With `a/link` pointing at `far/deep`, the path
`a/link/..` is `a` by name and `far` to the operating system (observed on
macOS). The lexical version must say so in its name and documentation.

## 2. A zipper over a directory snapshot

A zipper is a focused subtree with the context around it
([Huet, 1997](https://www.cs.tufts.edu/~nr/cs257/archive/gerard-huet/zipper.pdf)).
In a directory tree the context records, at each level, the name taken and
the other entries. Reading off the names gives the path from the root. A
Hodos path is what remains of a zipper when the other entries are
forgotten.

- `up` after `down(name)` gives back the same position. The context
  remembers what the path in section 1 forgets.
- `down` can fail, because the name may be missing.
- Moving along a relative path is a fold of `down`, so it must respect
  append: moving by `a . b` equals moving by `a`, then by `b`.
- Edits at the focus are kept on the way up. The result is a new tree, and
  comparing it with the old one gives a plan of changes to review.

Uses: a file tree in a user interface, a planned refactoring or scaffold
with a dry run, and tests that need a file system without a disk.

Prior art: the Haskell package
[directory-contents](https://hackage.haskell.org/package/directory-contents-0.2.0.2/docs/System-Directory-Contents-Zipper.html)
has a zipper over a directory tree. Kiselyov and Shan's
[Zipper File System](https://hackage.haskell.org/package/ZFS) builds a file
server on zippers and delimited continuations, with copy-on-write between
clients.

## 3. Walking the live file system

A zipper's laws do not hold on a live file system. Another process can
rename or delete a directory between two steps, so `up` after `down` need
not return to the same place.

The closest sound design holds an open handle for each directory on the
way down, and goes up by dropping the last handle and never by asking for
`..`. That stack of handles has the shape of a zipper's context. It cannot
climb above its first handle. Opening each child must also refuse symbolic
links, or a link can still lead out.

Prior art: Rust's [cap-std](https://github.com/cap-std/cap-std) gives a
directory handle that refuses paths leading outside it, through `..`,
symbolic links or absolute paths. Linux and FreeBSD offer the same rule in
the kernel, under the name `RESOLVE_BENEATH`.

Open question: `node:fs` in Node 26.6.0 exports no function that opens a
path relative to an open directory. This layer would need a native module
or another runtime. Settle that before any design. This would be a separate package,
since it performs effects.

## 4. Typed URL routes

Decided on 2026-12-22: after 1.0, Hodos does every job of
[@simspace/trout](https://gitlab.com/simspace-oss/trout). In the owner's
words, "It should do all the business functions." It need not copy that API
or accept every input that it accepts.

A route describes a family of URLs, such as `/users/:userId?page=2`. From the
source of version 0.0.6, read on 2026-12-22, the jobs are

- describe a route from fixed names, typed route parameters, and required or
  optional query parameters
- extend a route, which drops the query parameters it had
- build a URL from values of the right types
- read a URL back into those values, or say why it does not match
- convert values: text, numbers, booleans, a fixed set of values, dates,
  lists, pairs, and a caller's own types
- give the pattern of a route to a router, such as `/users/:userId`
- turn a failure into text for a person.

What is hard:

- A query is a different structure from a path. Its names can repeat, and
  whether their order matters is up to the server.
- A parameter's text must be a valid name, so `..` and an empty text are
  refused. trout writes both into the URL. A route then needs a way to report
  that a value cannot be written.
- Numbers and dates have many spellings. trout reads an empty text as the
  number 0. A strict reader and a lenient one would each need a rule.

Settle first: what a repeated or unknown query parameter means, whether `+` in
a query is a space, whether a route fixes the slash at its end, and how a
caller supplies a conversion without a dependency on a schema library.

## 5. The file name in Content-Disposition

A candidate, added on 2026-12-22 with the owner's agreement: read and write the
file name in this HTTP header, which suggests a name for a download. Other
headers stay out.

The header has two forms of the name. `filename` holds plain text, and
`filename*` holds percent-encoded text with its character set, as in
`filename*=UTF-8''%e2%82%ac%20rates` for `€ rates`.
[RFC 6266](https://www.rfc-editor.org/rfc/rfc6266.html) defines the header and
[RFC 8187](https://www.rfc-editor.org/rfc/rfc8187.html) the encoding.

- Reading: RFC 6266 says to prefer `filename*`, to treat the name as advice,
  and never to let it lead to a write outside the allowed place. It counts both
  `/` and `\` as separators. A Windows or URL name can hold neither, and a POSIX
  name can hold `\`.
- Writing: the RFC suggests a plain `filename` first, for old programs, and
  then `filename*`. The plain form cannot hold every name.

Settle first: which target's rules a received name must meet, whether the
stricter check for names from strangers applies, whether a folder in the name
is refused or dropped, and what the plain form says when it cannot hold the
name.

## 6. Adapters for Effect, fp-ts and neverthrow

Decided on 2026-12-23: the three adapters ship together, in the first release
after 1.0. Each is an optional entry point with an optional peer dependency,
and the main entry imports none of them. The Effect adapter was part of 1.0
until then.

- [Effect 4](https://github.com/Effect-TS/effect): functions that return its
  `Result`, schemas for paths and names, and a reducer that joins relative
  directories.
- [fp-ts](https://github.com/gcanti/fp-ts): functions that return an `Either`,
  the monoid of relative directories as a `Monoid`, and `equals` as an `Eq`.
- [neverthrow](https://github.com/supermacro/neverthrow): functions that return
  its `Result`.

Settle first whether a failure keeps the core's `_tag`, as decided for Effect,
or has the public `code`, for fp-ts and for neverthrow. All entries must share
one copy of the core, because each copy has its own private keys and would
refuse the paths of another.

fp-ts finds its types through a global registry that each library adds to
(see [research](research.md), section 4). That registry must not reach the
core or the main entry point. Settle first which types need an entry in it,
if any, and how a test shows that the main entry's declarations are free of
it.

## 7. Candidates from 2026-12-22

The owner likes these ideas. They are sorted by what each one needs, and the
order means nothing.

### Only the core

#### Names from an archive

An archive entry can be named `../../evil.sh`, and joining that to a folder
writes outside it ([Zip
Slip](https://security.snyk.io/research/zip-slip-vulnerability)). Reading each
entry as a relative path refuses the climb. A link inside an archive can still
lead out, and a path cannot stop that. Settle how to read an entry that uses
`\`, which entries are folders, and whether one bad entry refuses the whole
archive.

#### `file://` URLs to and from native paths

Node's
[`fileURLToPath`](https://nodejs.org/api/url.html#urlfileurltopathurl-options)
decodes `%2e%2e` and then resolves it, by its own documentation. Hodos could
refuse it. A `URL` object has already resolved such names, so the input must be
text. A Windows share has more than one spelling ([RFC
8089](https://www.rfc-editor.org/rfc/rfc8089.html), appendix E.3). Settle which
are read and which one is written.

#### PATH lists

A list such as `/usr/bin:/bin`, split at `:` on POSIX and `;` on Windows. A
POSIX directory whose name has a colon [should not be in
one](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html),
and an empty entry means the current directory. So writing can fail, and
reading must refuse or explain an empty entry. Settle what Windows does with
quotes.

#### Names that collide

`README` and `readme` are two names to Hodos and can be one file on Windows or
macOS. A check over a list would find such pairs before anything is written.
Each file system has its own rule for case and Unicode form, so the answer can
only be "may collide". Settle whose rules it follows, and which Unicode
version.

#### Length checks

Say that a name or a path is too long for a file system before the write fails.
A limit on a whole path breaks append, since two short paths can make a long
one, so it belongs in a separate check. Settle the limits, their sources, and
whether each counts bytes or UTF-16 units.

#### Any text as a name

A reversible escape that turns text such as `a/b: draft` into a valid name, and
back. The escape character must itself be escaped, the result must avoid device
names and dots at the end, and it gets longer. Settle the spelling, which could
never change after a release.

### A new target

#### Object storage keys

A key such as `videos/2014/a.wmv`. [Amazon
S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html) has
no folders and only infers them from `/`. A key may hold any UTF-8
character and some uses of `../`, and has a limit of 1,024 bytes. Hodos would refuse keys that
exist. Settle whether to follow one service or a common part of several.

#### JSON Pointer

A path into a JSON document, such as `/a~1b` ([RFC
6901](https://www.rfc-editor.org/rfc/rfc6901.html)). Splitting, escaping and
append carry over. The rules for names do not: every text is a valid name, the
empty one and `..` included, and there are no files or directories. Settle
whether a target may lack an endpoint.

### More from the compiler

#### Literals checked by the compiler

`posix.literal("src/lib")` would fail to compile if the text were wrong, and
need no result. TypeScript's template types can refuse a slash, as trout does.
Checking every rule in types would write the rules twice, against the rule of
one authoritative place. Settle which rules the types check, and what happens
to the rest at runtime.

#### Which directory a relative path starts from

A type for "relative to the project root", so that joining such a path to
another folder does not compile. Haskell's `strong-path` does this. The name of
the starting place exists only in the types, so the caller vouches for it when a
path is read from text. It adds a parameter to every path type, and append must
carry it. Settle whether a caller who does not want it ever sees it.

### Another tool's interface

#### Standard Schema

One [interface](https://standardschema.dev/) that validation libraries share,
so that a tool can accept any of them. It is a set of types that may be copied,
without a dependency. A failure there is a list of issues, each with a message
for a person, and Hodos errors have no message. Settle who writes the messages,
and what the input to a path schema is, since a reader also needs an anchor and
an endpoint.

#### Generators for fast-check

A separate package that makes valid paths for a user's own property tests. The
tests here already have such generators. Settle whether they are ready to be
public, since changing one changes other people's tests.

#### A lint rule

Reports paths joined as strings, such as `dir + "/" + name`. A rule that reads
only syntax cannot tell a path from other text with a slash. Settle whether it
may use type information, and how many false reports are acceptable.

## Smaller candidates

- `stripPrefix` and `relativeTo`, the partial inverse of append. See "Paths
  below other paths".
- A `.pipe()` method on paths, as in
  `root.pipe(append(tenant), append(filename))`. The owner asked on
  2026-12-21 to consider it later. It needs no dependency and no import of
  a `pipe` function. It would be the first public method on a path value,
  so settle what it means for opaque values, equality and the Effect
  adapter, where Effect's `Pipeable` is the interface to match.
- A total order that agrees with equality, for deterministic listings.
- "Is inside", by name only, and the longest common directory of two paths
  under one root. See "Paths below other paths".
- Admission that reports every bad segment instead of the first. See "Every
  bad name at once".

## Abstractions that would earn their keep

Added on 2026-12-23 at the owner's request. Each one settles a question of
design or gives laws to test. None needs a new public name for itself.

### Paths below other paths

Directory `a` is above path `b` when `b` is `a` with a relative path appended.
Under one root this is a partial order, and any two directories have a longest
common directory, which is their greatest lower bound (a meet-semilattice).
Two directories side by side have nothing below both, so it is not a lattice.
Two roots have nothing in common, so across roots the answer is absent.

"Is inside", `stripPrefix` and the longest common directory are three views of
this one order. Design them together, so that they cannot disagree:

- `b` is inside `a` exactly when `stripPrefix` succeeds.
- Appending what `stripPrefix` gives to `a` gives `b` back.
- `a` is above `b` exactly when their longest common directory is `a`.

All of this is by name only. A symbolic link can still lead out.

### `parse` and `render` as a prism

A prism is a reader that can fail together with a writer that cannot. Its laws
say that reading what was written gives the value back, and that a text which
reads is the text that writing gives. The strict `parse` and `render` satisfy
both for a fixed anchor and endpoint. `parseLenient` breaks the second, since
it accepts several spellings. The fp-ts adapter could offer a `Prism` for users
of [monocle-ts](https://github.com/gcanti/monocle-ts). Settle whether that is
worth another optional dependency, or only an example in the documentation.

### Every bad name at once

A `Result` that stops at the first failure is a monad. One that collects
failures is only an applicative, usually called a validation, because a later
step cannot run on a value that is missing. The names of a path do not depend
on each other, so their faults can be collected. The root, the anchor and the
endpoint would still stop at the first. Settle the shape of the list of faults,
and whether it is another function or an option.

### Considered and left out

- State: a reader passes on the remaining text once, so there is no chain.
- Reader: `append(child)` already waits for its base, as an fp-ts `Reader`
  does. An application's layout, with one root and many paths under it, would
  make a good example in the documentation of the adapters.
- Foldable and Traversable: a path holds names and no other type, so it cannot
  be an instance. `segmentsOf` gives an array, which can be folded.
- Magma: relative directories are already a monoid, which says more.
- Ring: a ring needs an addition that can be undone, and paths have none. Sets
  of relative directories, with union and append, form a semiring. That matters
  only if Hodos describes many paths at once, as a glob does.

## Suggested order

This order is from 2026-12-21 and covers sections 1 to 3 and the smaller
candidates. The work added on 2026-12-22 has no order yet.

`stripPrefix` first, since tests will already have it. Then section 1,
which reuses the 1.0 algebra. Section 2 is the most distinctive and could
be its own package on top of Hodos. Section 3 waits for its open question.
