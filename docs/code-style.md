# Code style in Hodos

These are the owner's rules for making `src` easy for a person to follow, from
reading the library on 2026-12-22. Every example is from that reading. All of
that code had passed its tests, its mutants (deliberate bugs that the tests must
catch) and its reviews, and some of it was still hard to follow.

Read this page with the `readable-functional-code` skill. Where the two differ,
follow this page.

## Code

**Use `pipe`. Never apply a curried function by hand.** A call made directly on
the result of another call reads from the inside out.

```ts
return flip(fromOption(name)(fault))       // no
return pipe(fault, fromOption(name), flip) // yes
```

Use `flow` when there is no value yet and the result is a function.

A call of a call is fine where Effect's own signature requires one, as in
`Effect.fn("name")(...)`. The lint bans such a call in `src`, which does not
import Effect. Do not apply the ban to an Effect adapter, or to tests that
import Effect.

**Reduce first, and name what is left.** The skill says to name every function
that is passed on. Before inventing a name, ask what the function already is.
Look for the function in Effect, and use Effect's name and behavior.

When this project defines a function that Effect has, such as `map`, start from
Effect's definition. Leave out the second call style, in which the value comes
first. Depart from it only where a rule here forbids it, and say so in a comment.
The table below is for code that uses these functions.

| Written by hand | What it is |
| --- | --- |
| `(option) => applyOption(option)` | `applyOption` |
| `(rule) => rule(text)` | `apply(text)` |
| `match({ onNone: none, onSome: f })` | `flatMap(f)` |
| the same, where `f` returns its argument | `flatten` |
| a success kept or refused by a test | `flatMap` of `liftPredicate` |

A wrapper such as the first is often there because a `const` is used before it
is declared. Move the declaration up.

**Name the question.** When a condition is a count, an index or a comparison of
parts, give a function the name of the question that it answers.

```ts
return paths.length === 1 ? appending(...paths) : compose(...paths) // no
return isPiped(paths) ? appending(...paths) : compose(...paths)     // yes
```

**Write each idea once.** When two types need the same function, write it once,
over the type lambda if need be, as `ap` does for `Option` and `Result`. A
helper that repeats part of another should call that other helper.

**Stop when the types get worse.** A shorter form is not simpler if TypeScript
then infers `unknown`, or if you have to spell the types out. `flip(map)` is an
example.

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
two explanations. When a comment turns to a second idea, it should say so. For
example, a comment that says `flatMap` does not nest has not yet told the reader
that a failure skips the next step.

**Choose the true word, and explain it.** "Container" is easy and wrong for a
monad. "Context" is right and says little by itself, so define it once: "a
context (meaning a container, like an array or `Option`, or some other thing
like a future result or an impure computation)".

**Say what the piece does here, then link out.** A few lines on what it is and
what it does in this library are enough. Do not teach the subject. Link the
clearest account that will last: a DOI if there is one, and an easier text
beside it. Open a link before citing it, and state no outside fact without a
source.

**Keep the facts.** When a function wraps a documented one, its comment must
repeat the facts of the one it wraps. The comment on the public `win32.share`
once said only that the function checks a server and a share name. The comment on
the function inside said which names are refused, and why, but someone who reads
the public comment never sees the inner comment.

**Leave out our paperwork.** The documentation of anything exported does not cite
a ruling, a finding or a task, because its reader cannot look one up.

## When a person finds a problem

Ask which rule or gate should have found the problem. If a machine can check for
it, add a gate, so that nobody has to find the same problem twice. If not, add a
rule to this page.
