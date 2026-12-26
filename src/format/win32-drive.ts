import type { DriveLetter } from "../domain/drive-letter.ts";
import { isDriveLetter } from "../domain/drive-letter.ts";
import type { Path } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { fail, succeed } from "../domain/result.ts";
import { drive } from "../domain/win32.ts";
import type { RootFault } from "./invalid-path.ts";
import { invalidRoot } from "./invalid-path.ts";

/**
 * Makes the root directory of a drive, or refuses a value that is not one
 * capital ASCII letter, as the reader refuses `c:\`.
 */
export const readDrive = (
  letter: DriveLetter,
): Result<Path<"win32", "abs", "dir">, RootFault> =>
  isDriveLetter(letter) ? succeed(drive(letter)) : fail(invalidRoot());
