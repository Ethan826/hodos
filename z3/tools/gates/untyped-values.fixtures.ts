import { inspect } from "node:util";
import { posix } from "../../src/facade/index.ts";
import { routeValues } from "../../test/facade/route-odd-values.ts";
import type { Sample } from "../../test/facade/wrong-kinds.ts";
import { names, samples, strangers } from "../../test/facade/wrong-kinds.ts";

/** Every value that the gate passes, by the label that a finding shows. */
export type Values = Readonly<Record<string, unknown>>;

const labelOfPath = ({ kind }: Sample): string =>
  ["path", kind.target, kind.anchor, kind.endpoint].join(" ");

const pathEntry = (sample: Sample): readonly [string, object] => [
  labelOfPath(sample),
  sample.path,
];

const strangerEntry = (
  value: unknown,
  index: number,
): readonly [string, unknown] => [
  `value ${String(index)} (${inspect(value, { breakLength: Infinity })})`,
  value,
];

const nameEntry = ([target, name]: readonly [string, object]): readonly [
  string,
  object,
] => ["name " + target, name];

/** A list with a hole, which TypeScript accepts as a list of anything. */
const holed: Array<unknown> = ["a"];
holed[2] = "b";

/**
 * Values of every kind: 22 that no function takes for a path or a name, one
 * name of each target, one path of each of the 16 kinds, and five more. A
 * function takes some of them, which each parameter says for itself.
 */
export const wrongValues: Values = {
  ...Object.fromEntries(strangers.map(strangerEntry)),
  ...Object.fromEntries(Object.entries(names).map(nameEntry)),
  ...Object.fromEntries(samples.map(pathEntry)),
  extension: posix.extension("json"),
  "boxed text": new String("a"),
  pattern: /a/u,
  "list with a hole": holed,
  "list of a number": [7],
};

/** The same values and those of the routes, for the entries for routes. */
export const wrongRouteValues: Values = { ...wrongValues, ...routeValues };
