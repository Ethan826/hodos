import { isText } from "./text.ts";

/** A single capital ASCII drive letter. */
export type DriveLetter =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z";

/**
 * Accepts exactly one ASCII capital letter from `A` through `Z` (`C`).
 * Refuses lowercase letters, digits and multiple letters (`c`, `1`, `CC`).
 */
const driveLetter = /^[A-Z]$/u;

/**
 * Whether an input is a single capital ASCII drive letter. It must be a text,
 * because the pattern alone would read the list `["C"]` as `C`.
 */
export const isDriveLetter = (input: unknown): input is DriveLetter =>
  isText(input) && driveLetter.test(input);
