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

/** Whether a text is a single capital ASCII drive letter. */
export const isDriveLetter = (text: string): text is DriveLetter =>
  driveLetter.test(text);
