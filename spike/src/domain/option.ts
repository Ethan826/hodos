import { identity, pipe } from "./flow.ts";
import type { TaggedUnion } from "./tagged.ts";

/**
 * A value that may be absent. The tags, the field name and the functions
 * below are those of Effect 4's `Option`, with Effect's definitions unless
 * a comment says otherwise. Each function takes the option last, so that
 * `flow` can join them. THIRD_PARTY_NOTICES.txt has Effect's license.
 *
 * They give Effect's answers for options made with `none` and `some`. Which
 * object holds the answer can differ. For example, Effect returns the same
 * `None` each time, and `none` here makes a new one.
 * @see https://github.com/Effect-TS/effect
 */
export type Option<A> = TaggedUnion<{
  None: object;
  Some: { value: A };
}>;

/** The present form of an option. */
type Some<A> = Extract<Option<A>, { readonly _tag: "Some" }>;

/** What to make of an absent value and of a present one. */
interface Cases<A, B, C> {
  readonly onNone: () => B;
  readonly onSome: (value: A) => C;
}

/** An absent value. */
export const none = (): Option<never> => ({ _tag: "None" });

/** A present value. */
export const some = <A>(value: A): Option<A> => ({ _tag: "Some", value });

/** Makes one value from either form of an option. */
export const match =
  <A, B, C>({ onNone, onSome }: Cases<A, B, C>) =>
  (option: Option<A>): B | C => {
    switch (option._tag) {
      case "None":
        return onNone();
      case "Some":
        return onSome(option.value);
    }
  };

/**
 * Gives the value of a `Some`, and calls the fallback only for `None`, as
 * Effect's `Option.getOrElse` does.
 */
export const getOrElse =
  <B>(onNone: () => B) =>
  <A>(option: Option<A>): A | B =>
    isSome(option) ? option.value : onNone();

/** Keeps a present option and calls the fallback only for `None`. */
export const orElse =
  <B>(fallback: () => Option<B>) =>
  <A>(option: Option<A>): Option<A | B> =>
    isSome(option) ? option : fallback();

/**
 * Runs the next step on a present value. `None` skips it and stays `None`.
 */
export const flatMap =
  <A, B>(change: (value: A) => Option<B>) =>
  (option: Option<A>): Option<B> =>
    isSome(option) ? change(option.value) : none();

/** Changes a present value and leaves an absent one as it is. */
export const map =
  <A, B>(change: (value: A) => B) =>
  (option: Option<A>): Option<B> =>
    isSome(option) ? some(change(option.value)) : none();

/**
 * Reads what a built-in JavaScript method returns, where `null` or `undefined`
 * means that there is nothing.
 */
export const fromNullishOr = <A>(value: A): Option<NonNullable<A>> =>
  value === null || value === undefined ? none() : some(value);

/** Keeps a value that passes a test, with the type the test proves. */
export const liftPredicate =
  <A, B extends A>(refinement: (value: A) => value is B) =>
  (value: A): Option<B> =>
    refinement(value) ? some(value) : none();

/**
 * The first present value in a list. Effect finds it with a loop that
 * reassigns a variable, which this project does not use.
 */
export const firstSomeOf = <A>(options: ReadonlyArray<Option<A>>): Option<A> =>
  pipe(options.find(isSome), fromNullishOr, flatten);

/**
 * Removes one layer of Option (`Some(Some(2))` gives `Some(2)`). If either
 * layer is absent, the result is `None`.
 */
export const flatten = <A>(option: Option<Option<A>>): Option<A> =>
  pipe(option, flatMap(identity<Option<A>>));

/**
 * Whether a value is present. Effect compares the `_tag`. The lint keeps
 * `_tag` for `switch`, so this looks for the field that only `some` adds.
 */
export const isSome = <A>(option: Option<A>): option is Some<A> =>
  "value" in option;
