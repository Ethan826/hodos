import { flow, pipe } from "../domain/flow.ts";
import { rootOf, segment } from "../domain/native.ts";
import type { AnyPath } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { liftPredicate, map } from "../domain/result.ts";
import { textOf } from "../domain/segment.ts";
import type { NativeRoot } from "../domain/start.ts";
import { nativeStart } from "../domain/start.ts";
import type { Endpoint, NativeTarget } from "../domain/target.ts";
import type { RootFault } from "./invalid-path.ts";
import { invalidRoot } from "./invalid-path.ts";
import type { Located, Reader } from "./parse.ts";
import { admitNameWith, parseWith } from "./parse.ts";
import type { Spelling } from "./render.ts";
import { renderWith } from "./render.ts";

/** Finds the start of a text in one concrete syntax. */
type Locate<T extends NativeTarget> = (
  text: string,
) => Result<Located<T>, RootFault>;

/** Changes a text to its strict spelling for the requested endpoint. */
type Respell = (endpoint: Endpoint<"native">) => (text: string) => string;

/** The reader and writer for one spelling of native paths. */
export interface NativeFormat {
  readonly parse: Reader<"native">;
  readonly parseLenient: Reader<"native">;
  readonly render: (path: AnyPath<"native">) => Result<string, RootFault>;
}

/** Uses one concrete syntax and the shared native name rules. */
export const nativeFormat = <T extends NativeTarget>(
  system: T,
  spelling: Spelling<"native">,
  locate: Locate<T>,
  respell: Respell,
): NativeFormat => {
  const parse = parseWith<"native">({
    spelling,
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

/** Passes a respelled text to the same reader used for strict texts. */
const lenientWith =
  (parse: Reader<"native">, respell: Respell): Reader<"native"> =>
  (anchor, endpoint, text) =>
    parse(anchor, endpoint, pipe(text, respell(endpoint)));

/** Writes a path only when its root has a spelling on the chosen system. */
const renderNative = (system: NativeTarget, spelling: Spelling<"native">) =>
  flow(
    liftPredicate(flow(rootOf, hasSpelling(system)), invalidRoot),
    map(renderWith(spelling, textOf)),
  );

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
