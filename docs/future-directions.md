# Directions after 1.0

Status: ideas, recorded 2026-12-21 at the owner's request. Nothing here is
approved or scheduled. The [vision](../vision.md) excludes parent
navigation from the initial release.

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

Prior art: Rust's [cap-std](https://github.com/asomers/cap-std) gives a
directory handle that refuses paths leading outside it, through `..`,
symbolic links or absolute paths. Linux and FreeBSD offer the same rule in
the kernel, under the name `RESOLVE_BENEATH`.

Open question: `node:fs` in Node 26.6.0 exports no function that opens a
path relative to an open directory. This layer would need a native module
or another runtime. Settle that before any design. This would be a separate package,
since it performs effects.

## Smaller candidates

- `stripPrefix` and `relativeTo`, the partial inverse of append.
- A `.pipe()` method on paths, as in
  `root.pipe(append(tenant), append(filename))`. The owner asked on
  2026-12-21 to consider it later. It needs no dependency and no import of
  a `pipe` function. It would be the first public method on a path value,
  so settle what it means for opaque values, equality and the Effect
  adapter, where Effect's `Pipeable` is the interface to match.
- A total order that agrees with equality, for deterministic listings.
- "Is inside", by name only, and the longest common directory of two paths
  under one root.
- Admission that reports every bad segment instead of the first.

## Suggested order

`stripPrefix` first, since tests will already have it. Then section 1,
which reuses the 1.0 algebra. Section 2 is the most distinctive and could
be its own package on top of Hodos. Section 3 waits for its open question.
