/**
 * With `Array<A>` and `Option<A>` you say two things. You name a context
 * (meaning a container, like an array or Option, or some other thing like
 * a future result or an impure computation), and the `A` in it. To write
 * one interface for every context, both must be left open.
 *
 * ```ts
 * type Fill<ThingHoldingA, A> = ThingHoldingA<A>
 * ```
 * TypeScript says "Type 'ThingHoldingA' is not generic". Even passing bare
 * `Option` fails with "Generic type 'Option' requires 1 type argument(s)".
 * A type parameter represents a finished type. `Option` behaves like a
 * function on types (a type constructor). The missing feature is called
 * higher-kinded types, which Haskell supports.
 *
 * We represent the context with an interface containing a blank, `Value`,
 * and an answer, `type`, that uses the blank (a type lambda).
 * ```ts
 * interface OptionLambda extends TypeLambda {
 *   readonly type: Option<this["Value"]>
 * }
 * ```
 * In an interface, `this` means whatever the final type turns out to be.
 * `(OptionLambda & { readonly Value: string })["type"]` fills the blank
 * and gives `Option<string>`. `Kind` does exactly that. `Fixed` is a second
 * blank for a part that map leaves alone, such as the failure of a Result.
 *
 * The functional programming library fp-ts looks each type up by name in
 * one global interface that every library adds to. Hodos avoids this
 * registry because it would ship in the type declarations of whoever
 * uses Hodos. `type-classes.ts` uses `Kind` to describe operations on
 * different contexts. `Kind<OptionLambda, never, string>` is `Option<string>`.
 *
 * @see Yallop and White, Lightweight higher-kinded polymorphism (2014)
 * https://doi.org/10.1007/978-3-319-07151-0_8
 * @see Arnaldi, Encoding HKTs in TypeScript (Once Again) (2021)
 * https://dev.to/effect/encoding-of-hkts-in-typescript-5c3
 */
export interface TypeLambda {
  /** The slot that the functions of an instance leave alone. */
  readonly Fixed: unknown;
  /** The slot that they change. */
  readonly Value: unknown;
}

/**
 * Lets TypeScript infer which context an instance describes.
 */
export interface TypeClass<F extends TypeLambda> {
  readonly [URI]?: F;
}

/**
 * Fills the two blanks in a type lambda and reads its answer.
 */
export type Kind<F extends TypeLambda, Fixed, Value> = F extends {
  readonly type: unknown;
}
  ? (F & { readonly Fixed: Fixed; readonly Value: Value })["type"]
  : never;

/** The key that ties an instance to its type for inference. It has no value. */
declare const URI: unique symbol;
