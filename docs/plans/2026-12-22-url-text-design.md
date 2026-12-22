# URL path text: design

Status: approved by the owner on 2026-12-22, with all three recommendations.

## Goal

Write and read the path part of an HTTP or HTTPS URL, with each name
percent-encoded exactly once. This finishes the three targets of 1.0.

## Already decided

From the owner decisions and section 3 of [research](../research.md):

- `url.segment` takes decoded text. A literal `%` is allowed there, so
  `100% done` is a valid name and is written `100%25%20done`.
- Encoded text is split at each `/` first. Then each name is decoded once, and
  then checked. An encoded `/`, `\` or `..` is refused.
- An empty name inside a path, as in `a//b`, is refused.
- A path ends with a slash or without one, and the two are different.
- Query and fragment are not part of a path.

## The API

```ts
url.render(path)                                    // "/api/caf%C3%A9"
url.parse("abs", "noTrailingSlash", "/api/caf%C3%A9")   // Result<Path, ...>
url.parseLenient("abs", "noTrailingSlash", "/api/caf%c3%a9")
```

The three functions have the names and shapes that `posix` and `win32` have.

## Rendering

Each name goes through `encodeURIComponent`, and `/` joins them. The empty
relative path is `./`.

| Path | Text |
| --- | --- |
| Root | `/` |
| Absolute `api`, `A?B#C`, no slash at the end | `/api/A%3FB%23C` |
| Relative `a b`, with a slash at the end | `a%20b/` |
| Relative `x:y`, no slash at the end | `x%3Ay` |

The last row matters. A relative URL that starts with `x:` would be read as a
scheme. The encoded colon prevents it.

## Reading

`parse` accepts exactly what `render` writes. An escape that `render` would not
write, such as `%41` for `A` or `%c3` in small letters, is refused.

`parseLenient` also accepts, and reads as the same name:

| Spelling | Example | Read as |
| --- | --- | --- |
| Small letters in an escape | `caf%c3%a9` | `caf%C3%A9` |
| An escape that is not needed | `%41pi` | `Api` |
| A character that a URL allows in a path as it is | `a:b@c` | `a%3Ab%40c` |
| `./` at the start | `./a` | `a` |

It does not add a slash at the end, because `/docs` and `/docs/` can be
different pages. It does not join repeated slashes, for the same reason. A
space, a letter such as `é`, `?` and `#` must be escaped, because a URL does
not allow them in a path (question 2).

A `+` is a plus sign. It means a space only in a query.

## Errors

`InvalidPath<"url">` gains one case. The other targets do not see it.

```ts
{ _tag: "InvalidEncoding"; position: number }
```

`position` counts the names from 0. The case covers an escape that is broken
(`%G1`), bytes that are not UTF-8 (`%C0%AF`), and a spelling that the reader
does not accept.

`//` at the start is `InvalidRoot`. A browser reads `//evil.example/x` as a
different server.

## What I measured

On 2026-12-22, with Node 26.6.0:

| Question | Result |
| --- | --- |
| Does the `URL` class change a rendered name? | No, for 23,627 characters sampled across Unicode. `u.pathname = url.render(path)` keeps the text as it is |
| What does `URL` do with `/a/%2e%2E/b`? | Silently reads it as `/b`. `url.parse` refuses it |
| Can decoding be made never to throw? | Yes. One expression for well-formed escapes agreed with `decodeURIComponent` on all 2,302,216 texts tried |

## Questions for the owner

The owner accepted every recommendation on 2026-12-22.

1. **Should Hodos join a path to a server?** The research planned a checked
   origin type and a function that makes a full URL. I recommend leaving both
   out. The standard class does it safely, as measured above:

   ```ts
   const address = new URL("https://example.com")
   address.pathname = url.render(path)
   ```

   An origin type would bring browser types into the core, and a second
   opinion on what a valid server name is. The cost: nothing stops someone
   from assigning a relative path there, and `URL` then adds a `/` at the
   start. The README would show the pattern.
2. **Should `parseLenient` accept unescaped letters such as `é`, and spaces?**
   I recommend no. People paste them, and browsers accept them, but they are
   not valid in a URL, and the text may come from a place that meant something
   else. Accepting them later would break nobody. Refusing them later would.
3. **Is one encoding error enough?** I recommend yes. The alternative is two
   cases, for a broken escape and for an unusual spelling. A caller who wants
   to accept unusual spellings already has `parseLenient`.

## How it will be built and tested

The shared reader gains one step, which turns a word into a name. It is the
decoder for URLs and does nothing for the other two.

- Every short text over `a`, `.`, `/`, `%2F`, `%2e`, `%41` and `%`, against a
  separate grammar.
- Both round trips, with names from all of Unicode.
- The `URL` class as the reference: assigning rendered text changes nothing.
- Every refusal by its exact error, `%2F`, `%5C`, `%2e%2E` and `%252F` among
  them.
- A bundle of `url.render` holds no reader and no name rules.
- Broken versions of each rule, one at a time.
