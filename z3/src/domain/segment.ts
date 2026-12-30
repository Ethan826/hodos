import type { InvalidSegment } from "./invalid-segment.ts";
import type { Extension } from "./extension.ts";
import { extensionText } from "./extension.ts";
import { pipe } from "./flow.ts";
import type { Option } from "./option.ts";
import type { Result } from "./result.ts";
import { fail, flip, fromOption } from "./result.ts";
import { firstFault } from "./segment-rules.ts";
import type { Rule } from "./segment-rules.ts";
import { shownBy } from "./shown.ts";
import type { Target } from "./target.ts";
import type { NotText } from "./text.ts";
import { isText, notText } from "./text.ts";

/**
 * One valid name in a path of the target `T`. It holds the target and text.
 * `admit` and `admitChecked` make one when a check of the text finds no
 * fault. `toPosix` makes one from an already checked Windows name.
 * Only this module can make one because the symbol key is not exported.
 *
 * `in out` requires an exact target type in either direction, so a
 * `Segment<"win32">` cannot be used as `Segment<Target>`. This also prevents
 * mixing a Windows name and a URL name in `ReadonlyArray<Segment<Target>>`,
 * preserving the name rules of the target when building a path.
 */
export interface Segment<in out T extends Target> {
  readonly [contents]: { readonly target: T; readonly text: string };
}

/**
 * The key that a name's data sits behind. It is not exported, so no other
 * module can build a name or change what one holds.
 */
const contents: unique symbol = Symbol("hodos/Segment");

/** The additional rules for a target with only common faults. */
const commonOnly: ReadonlyArray<Rule<never>> = [];

/**
 * Admits a name by checking text against a target's rules. A valid name
 * keeps its text exactly, including letter case and Unicode form.
 */
export const admit = <T extends Target>(
  target: T,
  refusedCharacter: RegExp,
  extraRules: ReadonlyArray<Rule<NoInfer<T>>> = commonOnly,
): ((text: string) => Result<Segment<T>, InvalidSegment<T>>) =>
  admitChecked(target, firstFault<T>(refusedCharacter, extraRules));

/**
 * Makes a name with the exact input text when the caller's check finds
 * no fault. An input that is not text is refused before the check, which
 * could misread it. `admitChecked` cannot tell whether that check is strict
 * enough. The check must refuse at least every name that the target's rules
 * refuse.
 */
export const admitChecked =
  <T extends Target, Fault>(
    target: T,
    check: (text: string) => Option<Fault>,
  ) =>
  (text: string): Result<Segment<T>, Fault | NotText> => {
    const name = () => seal(target, text);
    return isText(text)
      ? pipe(text, check, fromOption(name), flip)
      : fail(notText());
  };

/**
 * Converts a checked Windows name to POSIX, whose name rules it also meets.
 */
export const toPosix = (name: Segment<"win32">): Segment<"posix"> =>
  seal("posix", textOf(name));

/**
 * Adds a dot and the extension to a checked name. The suffix adds no
 * character the target forbids and ends in a letter or digit, so it leaves
 * no trailing dot or space. Where Windows name rules apply, a device name
 * would already have been refused before the suffix was added.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 */
export const withExtension =
  <T extends Target>(extension: Extension) =>
  ({ [contents]: { target, text } }: Segment<T>): Segment<T> =>
    seal(target, text + "." + extensionText(extension));

/**
 * Whether an unknown value is a name of exactly this target. A name made by a
 * second copy of Hodos is refused, because each copy has its own private key.
 */
export const isSegment =
  <T extends Target>(target: T) =>
  (input: unknown): input is Segment<T> =>
    isAnySegment(input) && input[contents].target === target;

/** The exact text of a name. */
export const textOf = <T extends Target>(name: Segment<T>): string =>
  name[contents].text;

/**
 * Stores the target and text behind a private symbol. Freezing both
 * objects prevents later changes. `seal` performs no checks itself and
 * relies on its callers in this module to supply a checked name.
 */
const seal = <T extends Target>(target: T, text: string): Segment<T> =>
  Object.freeze({
    __proto__: shownName,
    [contents]: Object.freeze({ target, text }),
  });

/** Whether an unknown value holds the private key of a name. */
export const isAnySegment = (input: unknown): input is Segment<Target> =>
  typeof input === "object" && input !== null && contents in input;

/** What `console.log` prints for a name. Another value stays as it is. */
const describeName = (value: unknown): unknown =>
  isAnySegment(value) ? value[contents] : value;

/** The prototype of every name. */
const shownName = /* @__PURE__ */ shownBy(describeName);
