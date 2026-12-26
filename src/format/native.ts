import { flow, pipe } from "../domain/flow.ts";
import { rootOf, segment } from "../domain/native.ts";
import type { AnyPath } from "../domain/path.ts";
import { checkPath, pathOf } from "../domain/path-kind.ts";
import type { Result } from "../domain/result.ts";
import { flatMap, liftPredicate, map } from "../domain/result.ts";
import { textOf } from "../domain/segment.ts";
import type { NativeRoot } from "../domain/start.ts";
import { nativeStart } from "../domain/start.ts";
import type { NativeTarget } from "../domain/target.ts";
import { expectedNativeEnd } from "./expected-word.ts";
import type { RootFault, UnwritablePath } from "./invalid-path.ts";
import { invalidRoot } from "./invalid-path.ts";
import type { Located, Reader, Respell } from "./parse.ts";
import { admitNameWith, lenientWith, parseWith } from "./parse.ts";
import type { Spelling } from "./render.ts";
import { renderWith } from "./render.ts";

/** Finds the start of a text in one concrete syntax. */
type Locate<T extends NativeTarget> = (
  text: string,
) => Result<Located<T>, RootFault>;

/** The reader and writer for one spelling of native paths. */
export interface NativeFormat {
  readonly parse: Reader<"native">;
  readonly parseLenient: Reader<"native">;
  readonly render: (path: AnyPath<"native">) => Result<string, UnwritablePath>;
}

/** Uses one concrete syntax and the shared native name rules. */
export const nativeFormat = <T extends NativeTarget>(
  system: T,
  spelling: Spelling<"native">,
  locate: Locate<T>,
  respell: Respell<"native">,
): NativeFormat => {
  const parse = parseWith<"native">({
    spelling,
    expectedEnd: expectedNativeEnd,
    readName: admitNameWith(segment),
    locate: flow(locate, map(nativeLocation<T>)),
  });
  return {
    parse,
    parseLenient: lenientWith(parse, respell),
    render: renderNative(system, spelling),
  };
};

/** Keeps an admitted root and the text that follows it. */
const nativeLocation = <T extends NativeTarget>({
  start,
  rest,
}: Located<T>): Located<"native"> => ({ start: nativeStart(start), rest });

/**
 * Writes a native path only when its root has a spelling on the chosen
 * system. Any other value is refused before its root is read.
 */
const renderNative = (system: NativeTarget, spelling: Spelling<"native">) => {
  const write = flow(
    liftPredicate(flow(rootOf, hasSpelling(system)), invalidRoot),
    map(renderWith(spelling, textOf)),
  );
  const check = checkPath(pathOf("native"));
  return (path: AnyPath<"native">): Result<string, UnwritablePath> =>
    pipe(path, check, flatMap(write));
};

/** Both systems spell relative paths. Each absolute root belongs to one. */
const hasSpelling =
  (system: NativeTarget) =>
  ({ kind }: NativeRoot<"abs" | "rel">): boolean => {
    switch (kind) {
      case "relative":
        return true;
      case "slash":
        return system === "posix";
      case "drive":
      case "share":
        return system === "win32";
    }
  };
