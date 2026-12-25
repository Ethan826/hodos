import type { Eq } from "fp-ts/lib/Eq.js";
import type { AnyPath } from "../../domain/path.ts";
import { equals } from "../../domain/path.ts";
import type { Target } from "../../domain/target.ts";

/** The equality of the paths of one target, as `equals` decides it. */
export const eqPathOf = <T extends Target>(): Eq<AnyPath<T>> => ({
  equals: (left, right) => equals<T>(left, right),
});
