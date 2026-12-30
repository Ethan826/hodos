import assert from "node:assert/strict";
import type {
  Action,
  Category,
  Monad,
  Monoid,
} from "../../src/domain/type-classes.ts";
import type { Kind, TypeLambda } from "../../src/domain/type-lambda.ts";

const addOne = (value: number) => value + 1;
const double = (value: number) => value * 2;
const same = (value: number) => value;
const functions = [same, addOne, double];

/** Checks every law of a functor, an applicative and a monad. */
export const checkMonad = <F extends TypeLambda, X>(
  instance: Monad<F>,
  values: ReadonlyArray<Kind<F, X, number>>,
) => {
  const { map, of, ap, flatMap } = instance;
  const constant = (value: Kind<F, X, number>) => () => value;
  const plain = (value: number): Kind<F, X, number> => of(value);
  const steps = [plain, ...values.map(constant)];
  const next = (step: (value: number) => Kind<F, X, number>) =>
    flatMap<X, number, number>(step);
  const constantFunction = (change: (value: number) => number) => () => change;
  const wrapFunction = (change: (value: number) => number) =>
    of<X, (value: number) => number>(change);
  const wrappedFunctions = (change: (value: number) => number) => {
    const wrap = map(constantFunction(change));
    return [wrapFunction(change), ...values.map(wrap)];
  };
  const functionValues = functions.flatMap(wrappedFunctions);
  for (const value of values) {
    assert.deepEqual(map(same)(value), value, "map identity");
    assert.deepEqual(next(plain)(value), value, "right identity");
    for (const first of functions) {
      const wrapped = of<X, typeof first>(first);
      assert.deepEqual(ap(value)(wrapped), map(first)(value), "ap and map");
      for (const second of functions) {
        const both = (input: number) => second(first(input));
        assert.deepEqual(
          map(second)(map(first)(value)),
          map(both)(value),
          "map composition",
        );
      }
    }
    for (const first of steps) {
      assert.deepEqual(next(first)(plain(3)), first(3), "left identity");
      for (const second of steps) {
        const both = (input: number) => next(second)(first(input));
        assert.deepEqual(
          next(second)(next(first)(value)),
          next(both)(value),
          "associativity",
        );
      }
    }
    for (const other of values) {
      const pair = (left: number) => (right: number) => [left, right];
      const withOther = (left: number) => map(pair(left))(other);
      const paired = ap(other)(map(pair)(value));
      assert.deepEqual(
        paired,
        flatMap<X, number, Array<number>>(withOther)(value),
        "ap runs the function first",
      );
    }
  }
  const composition =
    (first: (value: number) => number) =>
    (second: (value: number) => number) =>
    (value: number) =>
      first(second(value));
  for (const value of values) {
    assert.deepEqual(ap(value)(wrapFunction(same)), value, "ap identity");
    for (const first of functionValues) {
      const applyToThree = (change: (value: number) => number) => change(3);
      assert.deepEqual(
        ap(plain(3))(first),
        ap(first)(of<X, typeof applyToThree>(applyToThree)),
        "interchange",
      );
      for (const second of functionValues) {
        const composed = ap(second)(
          ap(first)(of<X, typeof composition>(composition)),
        );
        assert.deepEqual(
          ap(value)(composed),
          ap(ap(value)(second))(first),
          "ap composition",
        );
      }
    }
  }
  for (const change of functions) {
    assert.deepEqual(
      ap(plain(3))(wrapFunction(change)),
      plain(change(3)),
      "homomorphism",
    );
  }
};

/**
 * Checks a monoid through a function that reads its values. Reading must turn
 * `combine` into `join`, so an instance that swaps its operands fails.
 */
export const checkMonoid = <A, R>(
  { combine, initialValue }: Monoid<A>,
  values: ReadonlyArray<A>,
  read: (value: A) => R,
  join: (first: R, second: R) => R,
) => {
  for (const first of values) {
    assert.deepEqual(
      read(combine(first, initialValue)),
      read(first),
      "right identity",
    );
    assert.deepEqual(
      read(combine(initialValue, first)),
      read(first),
      "left identity",
    );
    for (const second of values) {
      assert.deepEqual(
        read(combine(first, second)),
        join(read(first), read(second)),
        "agreement with join",
      );
      for (const third of values) {
        assert.deepEqual(
          read(combine(combine(first, second), third)),
          read(combine(first, combine(second, third))),
          "associativity",
        );
      }
    }
  }
};

/** Reads a subject and a move, and says what the move should make. */
interface ActionReader<Subject, Move, R, S> {
  readonly subject: (subject: Subject) => R;
  readonly move: (move: Move) => S;
  readonly join: (subject: R, move: S) => R;
}

/**
 * Checks that an action follows its monoid. The laws also hold for an action
 * that does nothing, so each move must agree with `join` as well.
 */
export const checkAction = <Subject, Move, R, S>(
  { monoid, act }: Action<Subject, Move>,
  subjects: ReadonlyArray<Subject>,
  moves: ReadonlyArray<Move>,
  reader: ActionReader<Subject, Move, R, S>,
) => {
  const read = reader.subject;
  for (const subject of subjects) {
    assert.deepEqual(
      read(act(subject, monoid.initialValue)),
      read(subject),
      "identity",
    );
    for (const first of moves) {
      assert.deepEqual(
        read(act(subject, first)),
        reader.join(read(subject), reader.move(first)),
        "agreement with join",
      );
      for (const second of moves) {
        assert.deepEqual(
          read(act(act(subject, first), second)),
          read(act(subject, monoid.combine(first, second))),
          "two moves",
        );
      }
    }
  }
};

/** Every kind of arrow that the category laws compose, through a reader. */
interface Arrows<F extends TypeLambda, Start, End, A, B> {
  readonly before: ReadonlyArray<Kind<F, A, End>>;
  readonly between: ReadonlyArray<Kind<F, Start, End>>;
  readonly after: ReadonlyArray<Kind<F, Start, B>>;
}

/** Checks a category on arrows into, at and out of its object. */
export const checkCategory = <F extends TypeLambda, Start, End, A, B, R>(
  { identity, compose }: Category<F, Start, End>,
  { before, between, after }: Arrows<F, Start, End, A, B>,
  read: (arrow: Kind<F, A, End> | Kind<F, Start, B> | Kind<F, A, B>) => R,
  join: (first: R, second: R) => R,
) => {
  for (const first of before) {
    assert.deepEqual(
      read(compose<A, End>(first, identity)),
      read(first),
      "right identity",
    );
    for (const second of between) {
      for (const third of after) {
        assert.deepEqual(
          read(compose<A, B>(first, third)),
          join(read(first), read(third)),
          "agreement with join",
        );
        const left = compose<A, B>(compose<A, End>(first, second), third);
        const right = compose<A, B>(first, compose<Start, B>(second, third));
        assert.deepEqual(read(left), read(right), "associativity");
      }
    }
  }
  for (const last of after) {
    assert.deepEqual(
      read(compose<Start, B>(identity, last)),
      read(last),
      "left identity",
    );
  }
};
