import system from "node:path";

/** Changes only native separators, preserving POSIX backslashes in names. */
export const slashPath = (path: string, separator = system.sep): string =>
  path.replaceAll(separator, "/");

/** Names a file from its root using slashes, refusing files outside it. */
export const pathFromRoot = (
  root: string,
  file: string,
  paths = system,
): string => {
  const relative = paths.relative(root, file);
  if (
    paths.isAbsolute(relative)
    || relative === ".."
    || relative.startsWith(".." + paths.sep)
  ) {
    throw new Error(`Path outside root ${root}: ${file}`);
  }
  return slashPath(relative, paths.sep);
};
