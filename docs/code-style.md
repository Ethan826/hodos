# Code style in Hodos

The owner's rules for `src`, from reading the library on 2026-12-22. Every
example is from that reading. All of the code had passed its tests, its mutants
and its reviews: those ask whether code is right, and these ask whether a person
can follow it.

Read this with the `readable-functional-code` skill. Where they differ, this
governs.

## Code

**Use `pipe`. Never apply a curried function by hand.** A call made directly on
the result of another call reads from the inside out.

```ts
return flip(fromOption(name)(fault))       // no
return pipe(fault, fromOption(name), flip) // yes
```

Use `flow` when there is no value yet and the result is a function.

A call of a call is fine where Effect's own signature asks for it, as in
`Effect.fn("name")(...)`. The lint bans it in `src`, which does not import
Effect. The ban must not reach an Effect adapter, or tests that import Effect.

**Reduce first, and name what is left.** The skill asks for a name on every
function that is passed on. Before inventing one, ask what the function already
is. Look in Effect, and use its name and behavior.

| Written by hand | What it is |
| --- | --- |
| `(option) => applyOption(option)` | `applyOption` |
| `(rule) => rule(text)` | `apply(text)` |
| `match({ onNone: none, onSome: f })` | `flatMap(f)` |
| the same, where `f` returns its argument | `flatten` |
| a success kept or refused by a test | `flatMap` of `liftPredicate` |

A wrapper such as the first is often there because a `const` is used before it
is declared. Move the declaration up.

**Write each idea once.** Two types that need the same function get one, over
the type lambda if need be, as `ap` does for `Option` and `Result`. A helper
that repeats part of another calls it.

**Stop when the types get worse.** A shorter form that makes TypeScript infer
`unknown`, or that needs its types spelled out, is not simpler. `flip(map)` is
an example.

## Comments

**Know who is reading.** They know TypeScript and some functional code, and they
have used paths. They do not know how Windows, POSIX, URLs or Unicode work
underneath, or words such as covariant and monad. Explain a term where it is
first needed.

**Be exact.** Say what a rule accepts and refuses, the cases that surprise, the
reason, and the source.

```ts
/** The Windows forbidden characters and controls. */ // no

/**
 * The characters Windows refuses anywhere in a name: `< > : " / \ | ? *` and
 * U+0000 to U+001F. U+007F to U+009F are allowed.
 */ // yes
```

**Show, then name.** Begin with something the reader already writes, and give
the term after it. Follow an abstract phrase with a small value: "one inside
another (for example, `[[1], [2]]` or `Some(Some(2))`)".

**One idea at a time.** What a higher-kinded type is and what a functor is are
two explanations. When a comment turns to a second idea, it says so. That
`flatMap` does not nest does not tell a reader that a failure skips the next
step.

**Choose the true word, and open it up.** "Container" is easy and wrong for a
monad. "Context" is right and says little by itself, so define it once: "a
context (meaning a container, like an array or `Option`, or some other thing
like a future result or an impure computation)".

**Give the part it plays, then link out.** Say what the piece is and what it
does in this library, in a few lines. Do not teach the subject. Link the
clearest account that will last: a DOI if there is one, and an easier text
beside it. Open a link before citing it, and state no outside fact without a
source.

**Keep the facts.** A function that wraps a documented one keeps its facts. The
public `win32.share` once said only that it checks a server and a share name,
while the function it wraps says which names are refused, and why. The reader of
the public one never sees the other.

**Leave out our paperwork.** The documentation of anything exported does not cite
a ruling, a finding or a task, because its reader cannot look one up.

## When a person finds something

Ask which rule or gate should have found it. If a machine can check it, add the
gate, so that nobody has to find it twice. If not, it goes in this file.
