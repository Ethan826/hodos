import type { Parameter, Steps } from "./untyped-trials.fixtures.ts";
import { inspectCalls } from "./untyped-trials.fixtures.ts";
import type { Values } from "./untyped-values.fixtures.ts";

/** What counts as a list, and the code for a wrong item in it. */
interface ListRule {
  readonly isList: (value: unknown) => boolean;
  readonly itemCode: string;
}

/** An export that is no function, such as `posix.root`. */
interface Constant {
  readonly kind: "constant";
}

/** An export with functions of its own, such as `win32` or `EqPath`. */
export interface Table {
  readonly [name: string]: Row | Table;
}

/** An export that another library defines, such as an Effect service. */
interface Foreign {
  readonly kind: "foreign";
  /** Whether the export is what the row says, by the library's own check. */
  readonly recognize: (exported: unknown) => boolean;
}

/** What the gate knows about one function. */
interface Callable {
  readonly kind: "function";
  /** The ways to call it. `append` has two. */
  readonly styles: ReadonlyArray<Steps>;
  /** Turns the export into a function, for a schema. */
  readonly prepare: (exported: unknown) => unknown;
}

type Row = Constant | Foreign | Callable;

/** What the gate found in one entry, and how much it looked at. */
export interface Report {
  readonly findings: ReadonlyArray<string>;
  readonly functions: number;
  readonly calls: number;
}

/** A row for an export that has no callable members. */
export const constant: Constant = { kind: "constant" };

/** A row for an export recognized by the library that defines it. */
export const foreign = (recognize: Foreign["recognize"]): Foreign => ({
  kind: "foreign",
  recognize,
});

/** An argument whose wrong values all have the same allowed refusal codes. */
export const parameter = (
  name: string,
  right: unknown,
  codes: ReadonlyArray<string>,
  isRight: (value: unknown) => boolean,
): Parameter => ({ name, right, codesFor: () => codes, isRight });

/** An argument that is a list, with one code for the list and one for items. */
export const listParameter = (
  name: string,
  right: unknown,
  { isList, itemCode }: ListRule,
  isRight: (value: unknown) => boolean,
): Parameter => {
  const codesFor = (value: unknown) => [isList(value) ? itemCode : "NotAList"];
  return { name, right, codesFor, isRight };
};

const unchanged = (exported: unknown): unknown => exported;

/** A function with one way to call it, a list of arguments for each call. */
export const takes = (...steps: Steps): Callable => takesAny([steps]);

/** A function with several ways to call it. */
export const takesAny = (
  styles: ReadonlyArray<Steps>,
  prepare = unchanged,
): Callable => ({ kind: "function", styles, prepare });

const isRow = (entry: Row | Table): entry is Row =>
  typeof entry.kind === "string";

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

/** Whether a value is a function or has one, as an fp-ts `Eq` does. */
const hasFunctions = (value: unknown): boolean => {
  const isFunction = (member: unknown) => typeof member === "function";
  return (
    isFunction(value)
    || (isObject(value) && Object.values(value).some(isFunction))
  );
};

const sum = (left: number, right: number) => left + right;

const merge = (reports: ReadonlyArray<Report>): Report => ({
  findings: reports.flatMap(({ findings }) => findings),
  functions: reports.map(({ functions }) => functions).reduce(sum, 0),
  calls: reports.map(({ calls }) => calls).reduce(sum, 0),
});

const found = (...findings: ReadonlyArray<string>): Report => ({
  findings,
  functions: 0,
  calls: 0,
});

/**
 * Compares the exports of an entry with its table, in both directions, and
 * calls each function with every value in each argument. A finding names the
 * export, the argument and the label of the value.
 */
export const inspectEntry = (
  path: string,
  exported: object,
  table: Table,
  values: Values,
): Report => {
  const inspectExport = (name: string): Report => {
    const entry = table[name];
    const place = path + "." + name;
    if (entry === undefined) return found(place + ": no row in the table");
    const value: unknown = Reflect.get(exported, name);
    if (isRow(entry)) return inspectRow(place, value, entry, values);
    return isObject(value)
      ? inspectEntry(place, value, entry, values)
      : found(place + ": not a group");
  };
  const names = Object.keys(exported);
  const isGone = (name: string) => !names.includes(name);
  const reportGone = (name: string) => found(`${path}.${name}: no such export`);
  return merge([
    ...(names.length === 0 ? [found(path + ": no exports")] : []),
    ...names.map(inspectExport),
    ...Object.keys(table).filter(isGone).map(reportGone),
  ]);
};

/** The row of an export that has no call for the gate to make. */
const inspectOther = (
  place: string,
  exported: unknown,
  row: Constant | Foreign,
): Report => {
  if (row.kind === "foreign") {
    return row.recognize(exported)
      ? found()
      : found(place + ": not what the table says");
  }
  return hasFunctions(exported)
    ? found(place + ": a function in the row of a constant")
    : found();
};

const inspectRow = (
  place: string,
  exported: unknown,
  row: Row,
  values: Values,
): Report => {
  if (row.kind !== "function") return inspectOther(place, exported, row);
  const called = row.prepare(exported);
  const inspectStyle = (steps: Steps) =>
    inspectCalls(place, called, steps, values);
  return merge([
    { findings: [], functions: 1, calls: 0 },
    ...row.styles.map(inspectStyle),
  ]);
};
