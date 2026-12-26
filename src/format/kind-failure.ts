import type { NotAList } from "../domain/list.ts";
import type { NotAName } from "../domain/name-kind.ts";
import type { NotAPath } from "../domain/path-kind.ts";
import type {
  ExtensionRefusal,
  ListRefusal,
  NameRefusal,
  PathRefusal,
} from "./coded-failure.ts";

/** Writes the refusal of an input that is not a path the function takes. */
export const pathFailure = ({ expected }: NotAPath): PathRefusal =>
  expected === undefined
    ? { code: "NotAPath" }
    : { code: "NotAPath", expected };

/** Writes the refusal of an input that is not a name of the target. */
export const nameFailure = ({ position }: NotAName): NameRefusal =>
  position === undefined
    ? { code: "NotAName" }
    : { code: "NotAName", position };

/** Writes the refusal of an input that is not a list. */
export const listFailure = (): ListRefusal => ({ code: "NotAList" });

/** Writes the refusal of a list of names. */
export const namesFailure = (
  fault: NotAList | NotAName,
): ListRefusal | NameRefusal =>
  "position" in fault ? nameFailure(fault) : listFailure();

/** Writes the refusal of an input that is not an extension. */
export const extensionKindFailure = (): ExtensionRefusal => ({
  code: "NotAnExtension",
});
