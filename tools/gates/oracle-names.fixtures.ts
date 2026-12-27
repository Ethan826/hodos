import type { ReservedNames } from "./oracle-lists.fixtures.ts";
import { charactersFrom, charactersIn } from "./oracle-lists.fixtures.ts";

/** Whether the rule under test refuses a name. */
type Refuses = (name: string) => boolean;

/** A comparison with CPython. */
interface Comparison {
  readonly compared: number;
  /** The names that only one of the two refuses. */
  readonly disputed: ReadonlyArray<string>;
}

const place = "{}";
const lastUnit = 0xffff;

/**
 * Hodos refuses `.` and `..`, because they lead to another folder. CPython
 * does not call them reserved.
 */
const isDotName = (name: string): boolean => name === "." || name === "..";

/** Each name of the list with CPython's answer. */
const answersIn = ({
  around,
  names,
  frames,
}: ReservedNames): ReadonlyArray<readonly [name: string, boolean]> => {
  const answersOf = ([base, flags]: readonly [string, string]) =>
    around.map(
      (frame, index) =>
        [frame.replace(place, () => base), flags[index] === "1"] as const,
    );
  const characters = charactersFrom(0, lastUnit);
  const answersInFrame = ([frame, ranges]: readonly [string, string]) => {
    const reserved = new Set(charactersIn(ranges));
    return characters.map(
      character =>
        [
          frame.replace(place, () => character),
          reserved.has(character),
        ] as const,
    );
  };
  return [
    ...Object.entries(names).flatMap(answersOf),
    ...Object.entries(frames).flatMap(answersInFrame),
  ];
};

/** Asks the rule about every name of the list. */
export const compareNames = (
  list: ReservedNames,
  refuses: Refuses,
): Comparison => {
  const answers = answersIn(list).filter(([name]) => !isDotName(name));
  const isDisputed = ([name, reserved]: readonly [string, boolean]) =>
    refuses(name) !== reserved;
  const nameOf = ([name]: readonly [string, boolean]) => name;
  return {
    compared: answers.length,
    disputed: [...new Set(answers.filter(isDisputed).map(nameOf))],
  };
};
