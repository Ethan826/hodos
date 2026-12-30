/** Expands record intersections while preserving field modifiers. */
type Shape<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { [K in keyof T]: Shape<T[K]> }
    : T;

/** Compares type structure, including optional fields and readonly. */
export type Exact<A, B> = 0 extends 1 & A
  ? false
  : 0 extends 1 & B
    ? false
    : (<T>() => T extends Shape<A> ? 1 : 2) extends <T>() => T extends Shape<B>
          ? 1
          : 2
      ? true
      : false;
