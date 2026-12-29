import assert from "node:assert/strict";
import type {
  Applicative,
  Traversable,
} from "../../src/domain/type-classes.ts";
import type { Kind, TypeLambda } from "../../src/domain/type-lambda.ts";

/** The context that adds nothing: a value is itself. */
export interface IdentityLambda extends TypeLambda {
  readonly type: this["Value"];
}
export const identityApplicative: Applicative<IdentityLambda> = {
  of: value => value,
  map: change => value => change(value),
  ap: argument => change => change(argument),
};

/** A value with a log. It shows the order in which the steps are joined. */
export interface Logged<A> {
  readonly log: ReadonlyArray<string>;
  readonly value: A;
}
export interface LoggedLambda extends TypeLambda {
  readonly type: Logged<this["Value"]>;
}
export const loggedApplicative: Applicative<LoggedLambda> = {
  of: value => ({ log: [], value }),
  map:
    change =>
    ({ log, value }) => ({ log, value: change(value) }),
  ap: argument => change => ({
    log: [...change.log, ...argument.log],
    value: change.value(argument.value),
  }),
};

/** A log around a list of answers: two contexts, one inside the other. */
export interface BothLambda extends TypeLambda {
  readonly type: Logged<ReadonlyArray<this["Value"]>>;
}
export const listApplicative: Applicative<ListLambda> = {
  of: value => [value],
  map: change => values => values.map(value => change(value)),
  ap: values => changes =>
    changes.flatMap(change => values.map(value => change(value))),
};
export interface ListLambda extends TypeLambda {
  readonly type: ReadonlyArray<this["Value"]>;
}
const bothApplicative: Applicative<BothLambda> = {
  of: value => loggedApplicative.of(listApplicative.of(value)),
  map: change => both => ({
    log: both.log,
    value: both.value.map(value => change(value)),
  }),
  ap: argument => change => ({
    log: [...change.log, ...argument.log],
    value: change.value.flatMap(apply =>
      argument.value.map(value => apply(value)),
    ),
  }),
};

/**
 * Checks the laws of a traversable. `read` tells everything that can be seen
 * of a value.
 */
export const checkTraversable = <T extends TypeLambda, Y>(
  { map, traverse }: Traversable<T>,
  values: ReadonlyArray<Kind<T, Y, number>>,
  read: (value: Kind<T, Y, unknown>) => string,
) => {
  type Of<A> = Kind<T, Y, A>;
  const same = (value: number) => value;
  const add = (value: number) => value + 1;
  const note = (value: number): Logged<number> => ({
    log: [`f ${String(value)}`],
    value: value * 2,
  });
  // Two answers for a single entry keep the lists short.
  const choose = (value: number) => (value === 2 ? [value, -value] : [value]);
  const both = (value: number): Logged<ReadonlyArray<number>> => {
    const { log, value: next } = note(value);
    return { log, value: choose(next) };
  };
  const inIdentity = traverse(identityApplicative);
  const inLog = traverse(loggedApplicative)<never, number, number>(note);
  const inList = traverse(listApplicative)<never, number, number>(choose);
  const inBoth = traverse(bothApplicative)<never, number, number>(both);
  const readAll = (all: ReadonlyArray<Of<number>>) =>
    all.map(each => read(each));
  for (const value of values) {
    const kept: Of<number> = inIdentity<never, number, number>(same)<Y>(value);
    assert.equal(read(kept), read(value), "identity");
    const mapped: Of<number> = inIdentity<never, number, number>(add)<Y>(value);
    assert.equal(read(mapped), read(map(add)<Y>(value)), "map");
    const logged: Logged<Of<number>> = inLog<Y>(value);
    const twice: ReadonlyArray<Of<number>> = inList<Y>(logged.value);
    const once: Logged<ReadonlyArray<Of<number>>> = inBoth<Y>(value);
    assert.deepEqual(once.log, logged.log, "composition");
    assert.deepEqual(readAll(once.value), readAll(twice), "composition");
    // Taking the value out of the log is a morphism to the plain context.
    const valueOnly = (input: number) => note(input).value;
    const plain: Of<number> = inIdentity<never, number, number>(valueOnly)<Y>(
      value,
    );
    assert.equal(read(logged.value), read(plain), "naturality");
    // `sequence` is `traverse` with a step that changes nothing.
    const notes: Of<Logged<number>> = map(note)<Y>(value);
    const pass = (step: Logged<number>) => step;
    const sequenced: Logged<Of<number>> = traverse(loggedApplicative)<
      never,
      Logged<number>,
      number
    >(pass)<Y>(notes);
    assert.deepEqual(sequenced.log, logged.log, "sequence");
    assert.equal(read(sequenced.value), read(logged.value), "sequence");
  }
};
