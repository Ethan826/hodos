import type { ReservedNames } from "./oracle-lists.fixtures.ts";
import { charactersFrom, charactersIn } from "./oracle-lists.fixtures.ts";

/** Whether the rule under test refuses a name. */
type Refuses = (name: string) => boolean;
type NameAnswer = readonly [name: string, reserved: boolean];

/** A comparison with CPython. */
interface Comparison {
  readonly compared: number;
  /** The names that only one of the two refuses. */
  readonly disputed: ReadonlyArray<string>;
}

const place = "{}";
const lastUnit = 0xffff;

/**
 * Hodos refuses `.` and `..` as names. They refer to the current and parent
 * directories. CPython treats them as path syntax and leaves them out of its
 * reserved-name rules.
 */
const isDotName = (name: string): boolean => name === "." || name === "..";

/** Each name of the list with CPython's answer. */
const answersIn = ({
  around,
  names,
  frames,
}: ReservedNames): ReadonlyArray<NameAnswer> => {
  const answersOf = ([base, flags]: readonly [string, string]) => {
    const substitute = () => base;
    const answerIn = (frame: string, index: number): NameAnswer => [
      frame.replace(place, substitute),
      flags[index] === "1",
    ];
    return around.map(answerIn);
  };
  const characters = charactersFrom(0, lastUnit);
  const answersInFrame = ([frame, ranges]: readonly [string, string]) => {
    const reserved = new Set(charactersIn(ranges));
    const answerFor = (character: string): NameAnswer => {
      const substitute = () => character;
      return [frame.replace(place, substitute), reserved.has(character)];
    };
    return characters.map(answerFor);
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
  const isComparable = ([name]: NameAnswer) => !isDotName(name);
  const answers = answersIn(list).filter(isComparable);
  const isDisputed = ([name, reserved]: NameAnswer) =>
    refuses(name) !== reserved;
  const nameOf = ([name]: NameAnswer) => name;
  return {
    compared: answers.length,
    disputed: [...new Set(answers.filter(isDisputed).map(nameOf))],
  };
};
