// An oracle for zippers that shares no code with Hodos. A tree is a list of
// rows, one for each entry, from its full path to its value. The path of the
// top is the empty text, and that of an entry below it is like "/a/b". The
// rows are in the order in which a person reads an indented list: an entry,
// then everything below it, then the entry after it. There are no nested
// objects, and each question is one about texts that begin with other texts.

/** An entry of a tree: its full path and its value. */
export type Row<A = number> = readonly [path: string, value: A];

/** A whole tree, and the full path of the entry where the focus is. */
export interface State<A = number> {
  readonly rows: ReadonlyArray<Row<A>>;
  readonly at: string;
}

const isIn = (path: string, folder: string) =>
  path === folder || path.startsWith(folder + "/");

/** The names in a full path. */
export const namesIn = (path: string): ReadonlyArray<string> =>
  path.split("/").slice(1);

/** The full path of the names. */
export const pathOf = (names: ReadonlyArray<string>): string =>
  names.map(name => "/" + name).join("");

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

/** Whether the rows contain the given full path. */
export const has = ({ rows }: State<unknown>, path: string): boolean =>
  rows.some(([each]) => each === path);

/** The rows of the tree at a path, as if that entry were the top. */
export const rowsAt = <A>(
  { rows }: State<A>,
  folder: string,
): ReadonlyArray<Row<A>> =>
  rows
    .filter(([path]) => isIn(path, folder))
    .map(([path, value]) => [path.slice(folder.length), value]);

/** The names just below a path, in order. */
export const namesBelow = (
  { rows }: State<unknown>,
  folder: string,
): ReadonlyArray<string> =>
  rows
    .map(([path]) => path)
    .filter(path => path !== "" && parentOf(path) === folder)
    .map(path => path.slice(folder.length + 1));

/** Moves the focus to a named child, if the child exists. */
export const down = <A>(
  state: State<A>,
  name: string,
): State<A> | undefined => {
  const at = `${state.at}/${name}`;
  return has(state, at) ? { ...state, at } : undefined;
};

/** Moves the focus to the parent, if the focus is below the top. */
export const up = <A>(state: State<A>): State<A> | undefined =>
  state.at === "" ? undefined : { ...state, at: parentOf(state.at) };

const under = <A>(folder: string, rows: ReadonlyArray<Row<A>>) =>
  rows.map(([path, value]): Row<A> => [folder + path, value]);

/** Puts rows where the rows at and below a path are. */
const swap = <A>(
  rows: ReadonlyArray<Row<A>>,
  folder: string,
  added: ReadonlyArray<Row<A>>,
): ReadonlyArray<Row<A>> => {
  const start = rows.findIndex(([path]) => path === folder);
  const kept = rows.filter(([path]) => !isIn(path, folder));
  return [...kept.slice(0, start), ...added, ...kept.slice(start)];
};

/** Replaces the subtree at the focus with the supplied rows. */
export const replace = <A>(
  { rows, at }: State<A>,
  tree: ReadonlyArray<Row<A>>,
): State<A> => ({ rows: swap(rows, at, under(at, tree)), at });

/** Appends a child at the focus if its name is unused there. */
export const insert = <A>(
  state: State<A>,
  name: string,
  tree: ReadonlyArray<Row<A>>,
): State<A> | undefined => {
  if (down(state, name) !== undefined) return undefined;
  const here = rowsAt(state, state.at);
  return replace(state, [...here, ...under("/" + name, tree)]);
};

/** Removes a subtree below the top and leaves the focus at its parent. */
export const remove = <A>(state: State<A>): State<A> | undefined =>
  state.at === ""
    ? undefined
    : { rows: swap(state.rows, state.at, []), at: parentOf(state.at) };

/** Renames an entry below the top if no sibling already has that name. */
export const rename = <A>(
  state: State<A>,
  name: string,
): State<A> | undefined => {
  if (state.at === "") return undefined;
  const at = `${parentOf(state.at)}/${name}`;
  if (at !== state.at && has(state, at)) return undefined;
  const rows = swap(state.rows, state.at, under(at, rowsAt(state, state.at)));
  return { rows, at };
};

/** Gives each row the value that `change` finds with the focus there. */
export const extend = <A, B>(
  { rows, at }: State<A>,
  change: (state: State<A>) => B,
): State<B> => ({
  rows: rows.map(([path]) => [path, change({ rows, at: path })]),
  at,
});

/**
 * Every tree with at most `size` entries whose names come from `alphabet`, in
 * every order. The values are 0, 1, 2 and so on, in the order of the rows, so
 * no two entries of a tree have the same one.
 */
export const everyTree = (
  alphabet: ReadonlyArray<string>,
  size: number,
): ReadonlyArray<ReadonlyArray<Row>> => {
  type Paths = ReadonlyArray<string>;
  const lists = (free: ReadonlyArray<string>, room: number): Array<Paths> => [
    [],
    ...free.flatMap(name => {
      const others = free.filter(other => other !== name);
      return trees(room).flatMap(first => {
        const inFirst = first.map(path => `/${name}${path}`);
        return lists(others, room - first.length).map(rest => [
          ...inFirst,
          ...rest,
        ]);
      });
    }),
  ];
  const trees = (room: number): Array<Paths> =>
    room < 1 ? [] : lists(alphabet, room - 1).map(list => ["", ...list]);
  return trees(size).map(paths => paths.map((path, index) => [path, index]));
};
