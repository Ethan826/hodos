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
