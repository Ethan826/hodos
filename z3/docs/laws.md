# The laws behind `append`

You can use Hodos without reading this page. `append` follows two laws, so you
can build a path in whatever groups of steps you like:

```ts
import { append, equals, url } from "hodos-path";

const a = url.directoryFrom(["a"]);
const b = url.directoryFrom(["b"]);
const c = url.directoryFrom(["c"]);

console.log(equals(append(append(a, b), c), append(a, append(b, c))));
console.log(equals(append(url.empty, a), a));
```

```text
true
true
```

The first `true` shows that grouping does not matter, and the second that the
empty directory changes nothing. Strings behave the same way with `+` and `""`.
Values that can be joined under these two laws are called a monoid. Relative
directories are the *free* monoid on names: a relative directory is exactly its
list of names, and two are equal only if their lists are.

An absolute directory is not part of that monoid, because it cannot be appended
to anything. Relative directories *act* on absolute ones: when you append a
relative directory to an absolute directory, you get an absolute directory below
the same root. [Research](research.md#2-algebra) has the definitions and
proofs, and the tests check the laws on generated paths.
