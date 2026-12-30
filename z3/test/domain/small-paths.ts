import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import { compose } from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../../src/domain/target.ts";
import { name, names } from "./fixtures.ts";

type Directory<T extends Target> = Path<T, Anchor, DirectoryEndpoint<T>>;

const alphabet = ["a", "ab", "b"];

const beginningWith = (first: string) => {
  const followedBy = (second: string) => [first, second];
  return [[first], ...alphabet.map(followedBy)];
};

const nonempty = alphabet.flatMap(beginningWith);

/** Every directory and file of up to two names under each specified root. */
export const smallPaths = <T extends Target>(
  constructors: Constructors<T>,
  roots: ReadonlyArray<Directory<T>>,
) => {
  const directoryOf = (texts: ReadonlyArray<string>) =>
    constructors.directory(names(constructors, texts));
  const directories = [[], ...nonempty].map(directoryOf);
  const filesEndingWith = (last: string) => {
    const file = constructors.file(name(constructors, last));
    const below = (first: string) =>
      compose(constructors.directory([name(constructors, first)]), file);
    return [file, ...alphabet.map(below)];
  };
  const files = alphabet.flatMap(filesEndingWith);
  const below = (root: Directory<T>) => {
    const underRoot = (child: Path<T, "rel", Endpoint<T>>) =>
      compose(root, child);
    return [...directories, ...files].map(underRoot);
  };
  const directoriesBelow = (root: Directory<T>) => {
    const underRoot = (child: Path<T, "rel", DirectoryEndpoint<T>>) =>
      compose(root, child);
    return directories.map(underRoot);
  };
  return {
    paths: roots.flatMap(below),
    directories: roots.flatMap(directoriesBelow),
    children: [...directories, ...files],
  };
};
