/**
 * These interfaces work with a context (meaning a container, like an array
 * or `Option`, or some other thing like a future result or an impure
 * computation).
 *
 * A type class is a shared interface for operations on different types.
 * Read `Kind<F, X, A>` as F holding an A.
 *
 * Laws are promises the types cannot check (`map(x => x)` must preserve
 * every value). Callers rely on them, so tests run every law on every instance.
 *
 * @see Ethan Kent, Obligatory Monad explainer (2024)
 * https://ethankent.dev/posts/obligatory-monad/
 * @see Wadler and Blott, How to make ad-hoc polymorphism less ad hoc (1989)
 * https://doi.org/10.1145/75277.75283
 */
import type { Kind, TypeClass, TypeLambda } from "./type-lambda.ts";
import { pipe } from "./flow.ts";

/**
 * A context you can map over, called a functor.
 * `[1, 2].map(x => 2 * x)` gives `[2, 4]`. The array's map knows about arrays,
 * and the supplied function only knows how to double a number. Option and
 * Result each know whether there is a value to change.
 *
 * Laws: mapping identity changes nothing; two maps equal one composed map.
 * @see Brent Yorgey, Typeclassopedia, Functor
 * https://wiki.haskell.org/Typeclassopedia
 */
export interface Functor<F extends TypeLambda> extends TypeClass<F> {
  readonly map: <A, B>(
    change: (value: A) => B,
  ) => <X>(fa: Kind<F, X, A>) => Kind<F, X, B>;
}

/**
 * An applicative adds `of` and `ap` to a functor. In Hodos, `of` makes a
 * present Option (`some(2)`) or a successful Result (`succeed(2)`).
 * `ap` calls a function held in an Option or Result with an argument in
 * another. For example, `Some(x => x + 1)` and `Some(2)` yield `Some(3)`.
 * An absent Option gives `None`. With Result, a failure of either operand
 * is returned, checking the function first. These operations let the tests
 * express how `all` collects successful results and returns the first failure.
 *
 * The four laws are identity, homomorphism, interchange and composition.
 * @see McBride and Paterson, Applicative programming with effects (2008)
 * https://doi.org/10.1017/S0956796807006326
 * https://www.staff.city.ac.uk/~ross/papers/Applicative.pdf
 */
export interface Applicative<F extends TypeLambda> extends Functor<F> {
  readonly of: <X, A>(value: A) => Kind<F, X, A>;
  readonly ap: <X, A>(
    fa: Kind<F, X, A>,
  ) => <B>(fab: Kind<F, X, (value: A) => B>) => Kind<F, X, B>;
}

/**
 * A context you can `flatMap` over: when the next step itself returns a
 * context, you get one context and not one inside another (for example,
 * `[[1], [2]]` or `Some(Some(2))`).
 *
 * What `flatMap` does besides depends on the context. For a Result, the next
 * step runs only on a success. A failure skips it and comes out unchanged,
 * so a chain of steps stops at the first one that fails. This is how a path
 * is read: for `posix.parse("abs", "file", "a//b")`, the check of the start
 * fails, so the empty name is never looked at.
 *
 * A monad extends Applicative. Laws: `of` leaves a chain unchanged on either
 * side (left and right identity); grouping steps gives the same result
 * (associativity); `flatMap` agrees with `map` and `ap`.
 * @see Wadler, Monads for functional programming (1995), section 3
 * https://doi.org/10.1007/3-540-59451-5_2
 * https://homepages.inf.ed.ac.uk/wadler/papers/marktoberdorf/baastad.pdf
 */
export interface Monad<F extends TypeLambda> extends Applicative<F> {
  readonly flatMap: <X, A, B>(
    change: (value: A) => Kind<F, X, B>,
  ) => (fa: Kind<F, X, A>) => Kind<F, X, B>;
}

/**
 * Derives `ap` from `map` and `flatMap`. It calls a function inside a Result
 * with an argument inside a Result. If both are successes, the answer is a
 * success (`succeed(x => x + 1)` and `succeed(2)` give `succeed(3)`). If either
 * failed, the result is that failure. If both failed, the failure of the
 * function is returned, since it is looked at first. For Option, either
 * absence gives `None`.
 */
export const apFrom =
  <F extends TypeLambda>({
    map,
    flatMap,
  }: Pick<Monad<F>, "map" | "flatMap">): Applicative<F>["ap"] =>
  <X, A>(argument: Kind<F, X, A>) =>
  <B>(change: Kind<F, X, (value: A) => B>): Kind<F, X, B> => {
    const transform = (fn: (value: A) => B) => pipe(argument, map(fn));
    return pipe(change, flatMap<X, (value: A) => B, B>(transform));
  };

/**
 * Joins two steps that each return a context into one step, and runs the
 * second on what the first gave. `down("src")` and `down("lib")` each take a
 * place in a tree and may find nothing. `composeK` makes one step of them,
 * which finds nothing if either does. A step from a value to a context is
 * called a Kleisli arrow, which gives `composeK` its `K`.
 * Effect has it for `Option` as `Option.composeK`.
 *
 * Laws, which follow from those of the monad: `of` changes nothing on either
 * side, and grouping three steps gives the same result. So the steps from a
 * type to itself are a monoid, as relative directories are.
 * @see Wadler, Monads for functional programming (1995), section 3
 * https://doi.org/10.1007/3-540-59451-5_2
 */
export const composeK =
  <F extends TypeLambda>({ flatMap }: Pick<Monad<F>, "flatMap">) =>
  <X, A, B, C>(
    first: (value: A) => Kind<F, X, B>,
    second: (value: B) => Kind<F, X, C>,
  ) =>
  (value: A): Kind<F, X, C> =>
    pipe(first(value), flatMap<X, B, C>(second));

/**
 * `extend(total)` on a zipper of file sizes can replace every folder's value
 * with the sum of the sizes below it. `map` supplies one old value at a time.
 * `extend` calls `total` once per entry with the whole context at that place,
 * so it can also read the children of the current folder.
 *
 * `flatMap` takes a step from a value to a context. `extend` takes one from a
 * context to a value, reversing the callback's direction. This interface
 * takes the context last. The fp-ts `Extend` interface takes it first.
 *
 * Law: `extend(g)` after `extend(f)` equals one `extend` of the function that
 * runs `extend(f)` and then `g` (associativity). It is the third law of a
 * comonad in the Haskell library `comonad`. fp-ts states none for `Extend`.
 * @see https://gcanti.github.io/fp-ts/modules/Extend.ts.html
 * @see https://hackage.haskell.org/package/comonad/docs/Control-Comonad.html
 * @see Uustalu and Vene, Comonadic notions of computation (2008)
 * https://doi.org/10.1016/j.entcs.2008.05.029
 */
export interface Extend<F extends TypeLambda> extends Functor<F> {
  readonly extend: <X, A, B>(
    change: (fa: Kind<F, X, A>) => B,
  ) => (fa: Kind<F, X, A>) => Kind<F, X, B>;
}

/**
 * Adds `extract` to `extend`, making a comonad. `extract` reads the value at
 * the place where the context is now, so there must always be one. A zipper
 * has it, and an `Option` does not, because it can be `None`.
 *
 * Laws: `extend(extract)` changes nothing (left identity); `extract` after
 * `extend(f)` gives what `f` gives (right identity); and the law of `Extend`.
 * `map(f)` equals `extend` of the function that extracts and then runs `f`.
 * The Haskell library `comonad` states these laws, and fp-ts does not.
 * @see https://gcanti.github.io/fp-ts/modules/Comonad.ts.html
 * @see https://hackage.haskell.org/package/comonad/docs/Control-Comonad.html
 * @see Uustalu and Vene, Comonadic notions of computation (2008)
 * https://doi.org/10.1016/j.entcs.2008.05.029
 */
export interface Comonad<F extends TypeLambda> extends Extend<F> {
  readonly extract: <X, A>(fa: Kind<F, X, A>) => A;
}

/**
 * If a step takes a file name and returns a `Result` with its contents,
 * traversing a tree of names gives one `Result` with a tree of contents.
 * The step runs for every value and can also return a task that reads the
 * file later. Traversal swaps the order of the two contexts.
 *
 * What it does with the steps depends on their context, so the caller passes
 * the `Applicative` for it. With `Result`, the first failure in the order of
 * the tree is the answer.
 *
 * The operation is that of `Traversable` in fp-ts, with the context last.
 * There it also extends `Foldable`, which Hodos does not have.
 *
 * Laws: in the context that adds nothing, `traverse` is `map` (identity).
 * Two traversals in succession equal one traversal in the composed contexts
 * (composition). A conversion that preserves the applicative operations can
 * run on each step's result or on the collected result (naturality).
 * The fp-ts documentation of `Traversable` does not state these three. It says
 * how `traverse` agrees with `sequence` and with `foldMap`. Jaskelioff and
 * Rypacek call identity and composition unitarity and linearity.
 * @see https://gcanti.github.io/fp-ts/modules/Traversable.ts.html
 * @see McBride and Paterson, Applicative programming with effects (2008)
 * https://doi.org/10.1017/S0956796807006326
 * @see Jaskelioff and Rypacek, An Investigation of the Laws of Traversals
 * (2012), section 3 https://doi.org/10.4204/EPTCS.76.5
 */
export interface Traversable<T extends TypeLambda> extends Functor<T> {
  readonly traverse: <F extends TypeLambda>(
    applicative: Applicative<F>,
  ) => <X, A, B>(
    step: (value: A) => Kind<F, X, B>,
  ) => <Y>(ta: Kind<T, Y, A>) => Kind<F, X, Kind<T, Y, B>>;
}

/**
 * Joins two values of one type (relative directories `a/` and `b/` give
 * `a/b/`). This is a semigroup. Law: grouping three joins gives the same
 * result.
 * @see Yorgey, Monoids: Theme and Variations (2012)
 * https://doi.org/10.1145/2364506.2364520
 */
export interface Semigroup<A> {
  readonly combine: (first: A, second: A) => A;
}

/**
 * Adds an empty value to a semigroup, making a monoid. Joining `./` with
 * a relative directory changes nothing on either side (the identity law).
 * @see Yorgey, Monoids: Theme and Variations (2012)
 * https://doi.org/10.1145/2364506.2364520
 */
export interface Monoid<A> extends Semigroup<A> {
  readonly initialValue: A;
}

/**
 * Appending a relative directory to `/a/` moves the absolute directory
 * (for example, `b/` gives `/a/b/`). This is a monoid action. Laws: empty moves
 * nothing, and consecutive moves equal a move by their joined value.
 * @see Yorgey, Monoids: Theme and Variations (2012), Variation V
 * https://doi.org/10.1145/2364506.2364520
 */
export interface Action<Subject, Move> {
  readonly monoid: Monoid<Move>;
  readonly act: (subject: Subject, move: Move) => Subject;
}

/**
 * Paths can join where a directory ends and a relative path starts
 * (`/a/` followed by `b` gives `/a/b`). These composable paths form a category.
 * Laws: grouping joins gives the same result; identity leaves either
 * side unchanged.
 * @see Fong and Spivak, Seven Sketches in Compositionality (2018), def. 3.6
 * https://arxiv.org/abs/1803.05316
 */
export interface Category<
  F extends TypeLambda,
  Start,
  End,
> extends TypeClass<F> {
  readonly identity: Kind<F, Start, End>;
  readonly compose: <A, B>(
    first: Kind<F, A, End>,
    second: Kind<F, Start, B>,
  ) => Kind<F, A, B>;
}
