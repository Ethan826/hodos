/** Values by name, with no key for a value that is absent. */
export type Values = Readonly<Record<string, unknown>>;

/** One entry of an object of values. */
export type Entry = readonly [name: string, value: unknown];

/** Makes an object of the values that are there. */
export const toValues = (entries: ReadonlyArray<Entry>): Values =>
  Object.fromEntries(entries);

/** Gives a value its name. */
export const toEntry =
  (name: string) =>
  (value: unknown): Entry => [name, value];
