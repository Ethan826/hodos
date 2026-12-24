import { flow, pipe } from "./flow.ts"
import type { TaggedUnion } from "./tagged.ts"

/**
 * A value that may be absent. The tags, the field name and the functions
 * below are those of Effect 4's `Option`. Each function takes the option
 * last, so that `flow` can join them.
 */
export type Option<A> = TaggedUnion<{
  None: object
  Some: { value: A }
}>

/** The present form of an option. */
type Some<A> = Extract<Option<A>, { readonly _tag: "Some" }>

/** What to make of an absent value and of a present one. */
interface Cases<A, B, C> {
  readonly onNone: () => B
  readonly onSome: (value: A) => C
}

/** An absent value. */
export const none = (): Option<never> => ({ _tag: "None" })

/** A present value. */
export const some = <A>(value: A): Option<A> => ({ _tag: "Some", value })

/** Makes one value from either form of an option. */
export const match =
  <A, B, C>({ onNone, onSome }: Cases<A, B, C>) =>
  (option: Option<A>): B | C => {
    switch (option._tag) {
      case "None":
        return onNone()
      case "Some":
        return onSome(option.value)
    }
  }

/** Keeps a present option and calls the fallback only for `None`. */
export const orElse =
  <B>(fallback: () => Option<B>) =>
  <A>(option: Option<A>): Option<A | B> =>
    isSome(option) ? option : fallback()

/**
 * Runs the next step on a present value. `None` skips it and stays `None`.
 */
export const flatMap = <A, B>(
  change: (value: A) => Option<B>,
): ((option: Option<A>) => Option<B>) =>
  match({ onNone: none, onSome: change })

/** Changes a present value and leaves an absent one as it is. */
export const map = <A, B>(
  change: (value: A) => B,
): ((option: Option<A>) => Option<B>) => flatMap(flow(change, some))

/**
 * Reads what a built-in JavaScript method returns, where `null` or `undefined`
 * means that there is nothing.
 */
export const fromNullishOr = <A>(value: A): Option<NonNullable<A>> =>
  value === null || value === undefined ? none() : some(value)

/** Keeps a value that passes a test, with the type the test proves. */
export const liftPredicate =
  <A, B extends A>(refinement: (value: A) => value is B) =>
  (value: A): Option<B> => refinement(value) ? some(value) : none()

/** The first present value in a list. */
export const firstSomeOf = <A>(options: ReadonlyArray<Option<A>>): Option<A> =>
  pipe(options.find(isSome), fromNullishOr, flatten)

/**
 * Removes one layer of Option (`Some(Some(2))` gives `Some(2)`). If either
 * layer is absent, the result is `None`.
 */
export const flatten = <A>(option: Option<Option<A>>): Option<A> =>
  pipe(option, flatMap(keepOption<A>))

/**
 * Returns the inner option as it is.
 */
const keepOption = <A>(option: Option<A>): Option<A> => option

/** Whether a value is present. */
const isSome = <A>(option: Option<A>): option is Some<A> => "value" in option
