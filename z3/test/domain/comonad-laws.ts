import assert from "node:assert/strict";
import type { Comonad, Monad } from "../../src/domain/type-classes.ts";
import { composeK } from "../../src/domain/type-classes.ts";
import type { Kind, TypeLambda } from "../../src/domain/type-lambda.ts";

/**
 * Checks every law of a functor and a comonad that `type-classes.ts` lists.
 * `read` tells everything that can be seen of a value. It is also used as a
 * function for `extend`, because no other function can tell more values apart.
 */
export const checkComonad = <F extends TypeLambda, X>(
  { map, extend, extract }: Comonad<F>,
  values: ReadonlyArray<Kind<F, X, number>>,
  read: (value: Kind<F, X, number> | Kind<F, X, string>) => string,
) => {
  const extractNumber = (value: Kind<F, X, number>) =>
    extract<X, number>(value);
  const tell = extend<X, number, string>(read);
  const tellAgain = extend<X, string, string>(read);
  const same = (value: number) => value;
  const write = (value: number) => `<${String(value)}>`;
  const twice = (text: string) => text + text;
  const writeTwice = (value: number) => twice(write(value));
  for (const value of values) {
    assert.equal(
      read(extend<X, number, number>(extractNumber)(value)),
      read(value),
      "left identity",
    );
    assert.equal(
      extract<X, string>(tell(value)),
      read(value),
      "right identity",
    );
    const both = (part: Kind<F, X, number>) => read(tell(part));
    assert.equal(
      read(tellAgain(tell(value))),
      read(extend<X, number, string>(both)(value)),
      "associativity",
    );
    assert.equal(read(map(same)<X>(value)), read(value), "map identity");
    assert.equal(
      read(map(twice)<X>(map(write)<X>(value))),
      read(map(writeTwice)<X>(value)),
      "map composition",
    );
    const writeHere = (part: Kind<F, X, number>) => write(extractNumber(part));
    assert.equal(
      read(map(write)<X>(value)),
      read(extend<X, number, string>(writeHere)(value)),
      "map as an extend",
    );
  }
};

/** Checks that `composeK` joins steps, and that `of` changes nothing. */
export const checkComposeK = <F extends TypeLambda, X>(
  instance: Monad<F>,
  steps: ReadonlyArray<(value: number) => Kind<F, X, number>>,
  inputs: ReadonlyArray<number>,
) => {
  type Step = (value: number) => Kind<F, X, number>;
  const compose = composeK<F>(instance);
  const join = (first: Step, second: Step): Step =>
    compose<X, number, number, number>(first, second);
  const nothing = (value: number) => instance.of<X, number>(value);
  for (const input of inputs)
    for (const first of steps) {
      assert.deepEqual(join(nothing, first)(input), first(input));
      assert.deepEqual(join(first, nothing)(input), first(input));
      for (const second of steps)
        for (const third of steps)
          assert.deepEqual(
            join(join(first, second), third)(input),
            join(first, join(second, third))(input),
            "associativity",
          );
    }
};
