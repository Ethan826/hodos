import type { Result } from "./result.ts"
import { flatMap, map, succeed } from "./result.ts"
import type { Monad } from "./type-classes.ts"
import type { TypeLambda } from "./type-lambda.ts"

/** `Result` as a type constructor. `Fixed` is the type of its failure. */
export interface ResultLambda extends TypeLambda {
  readonly type: Result<this["Value"], this["Fixed"]>
}

/** `Result` as a functor, an applicative and a monad. */
export const resultMonad: Monad<ResultLambda> = {
  map,
  of: succeed,
  ap: (result) => flatMap((change) => map(change)(result)),
  flatMap,
}
