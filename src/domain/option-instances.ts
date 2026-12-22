import type { Option } from "./option.ts"
import { firstSomeOf, flatMap, map, none, some } from "./option.ts"
import type { Monad, Monoid } from "./type-classes.ts"
import type { TypeLambda } from "./type-lambda.ts"

/** `Option` as a type constructor. An absence holds nothing in `Fixed`. */
export interface OptionLambda extends TypeLambda {
  readonly type: Option<this["Value"]>
}

/** `Option` as a functor, an applicative and a monad. */
export const optionMonad: Monad<OptionLambda> = {
  map,
  of: some,
  ap: (option) => applyOption(option),
  flatMap,
}

/** Keeps the first present value. `firstSomeOf` is its fold. */
export const firstSome = <A>(): Monoid<Option<A>> => ({
  combine: (first, second) => firstSomeOf([first, second]),
  initialValue: none(),
})

/** Applies a present function to a present argument. */
const applyOption =
  <A>(option: Option<A>) =>
  <B>(change: Option<(value: A) => B>): Option<B> => {
    const apply = (transform: (value: A) => B) => map(transform)(option)
    return flatMap(apply)(change)
  }
