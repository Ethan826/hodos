import type { Kind, TypeClass, TypeLambda } from "./type-lambda.ts"

/**
 * A type constructor whose held values can be transformed by `map`.
 * The laws are identity and composition.
 */
export interface Functor<F extends TypeLambda> extends TypeClass<F> {
  readonly map: <A, B>(
    change: (value: A) => B,
  ) => <X>(fa: Kind<F, X, A>) => Kind<F, X, B>
}

/**
 * A functor that can hold a plain value and join a function with its
 * argument. Laws: identity, homomorphism, interchange and composition.
 */
export interface Applicative<F extends TypeLambda> extends Functor<F> {
  readonly of: <X, A>(value: A) => Kind<F, X, A>
  readonly ap: <X, A>(
    fa: Kind<F, X, A>,
  ) => <B>(fab: Kind<F, X, (value: A) => B>) => Kind<F, X, B>
}

/**
 * An applicative whose next step may depend on the last value. Laws: left
 * and right identity, associativity, and agreement with `map` and `ap`.
 */
export interface Monad<F extends TypeLambda> extends Applicative<F> {
  readonly flatMap: <X, A, B>(
    change: (value: A) => Kind<F, X, B>,
  ) => (fa: Kind<F, X, A>) => Kind<F, X, B>
}

/** Values that join in order. Law: associativity. */
export interface Semigroup<A> {
  readonly combine: (first: A, second: A) => A
}

/**
 * A semigroup with a value that changes nothing. Law: identity on both
 * sides. The fields are those of Effect 4's `Reducer`.
 */
export interface Monoid<A> extends Semigroup<A> {
  readonly initialValue: A
}

/**
 * A monoid that moves the values of another type. Laws: the initial value
 * moves nothing, and two moves in a row equal the move by their combination.
 */
export interface Action<Subject, Move> {
  readonly monoid: Monoid<Move>
  readonly act: (subject: Subject, move: Move) => Subject
}

/**
 * Arrows that compose through one object, which is written `Start` where an
 * arrow leaves it and `End` where one arrives. Laws: associativity, and
 * `identity` changes nothing on either side.
 */
export interface Category<F extends TypeLambda, Start, End>
  extends TypeClass<F> {
  readonly identity: Kind<F, Start, End>
  readonly compose: <A, B>(
    first: Kind<F, A, End>,
    second: Kind<F, Start, B>,
  ) => Kind<F, A, B>
}
