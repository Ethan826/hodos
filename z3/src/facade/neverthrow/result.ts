import type { Result } from "neverthrow";
import { err, ok } from "neverthrow";
import type { SafeResult } from "../safe-result.ts";

/** Turns a public result into neverthrow's `Result`, with the same failure. */
export const toResult = <Data, Failure>(
  result: SafeResult<Data, Failure>,
): Result<Data, Failure> =>
  result.success ? ok(result.data) : err(result.error);
