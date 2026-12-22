/** The key that ties an instance to its type for inference. It has no value. */
declare const URI: unique symbol

/**
 * A type constructor written as an interface, after Effect 4's `TypeLambda`.
 * An instance adds a `type` field that reads the two slots through `this`.
 * Nothing is registered globally, so no module is augmented.
 */
export interface TypeLambda {
  /** The slot that the functions of an instance leave alone. */
  readonly Fixed: unknown
  /** The slot that they change. */
  readonly Value: unknown
}

/** Lets TypeScript find the type constructor of an instance. */
export interface TypeClass<F extends TypeLambda> {
  readonly [URI]?: F
}

/** Applies a type constructor to its two slots. */
export type Kind<F extends TypeLambda, Fixed, Value> = F extends {
  readonly type: unknown
}
  ? (F & { readonly Fixed: Fixed; readonly Value: Value })["type"]
  : never
