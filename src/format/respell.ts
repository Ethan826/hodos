import type { Endpoint, NativeTarget } from "../domain/target.ts"

/** Ends a directory in a separator where `openEnd` matches. */
export const closeDirectory =
  (openEnd: RegExp, separator: string) =>
  (endpoint: Endpoint<NativeTarget>) =>
  (text: string): string =>
    endpoint === "dir" ? text.replace(openEnd, () => separator) : text
