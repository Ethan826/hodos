import { Result } from "effect";
import type { Result as CoreResult } from "../../domain/result.ts";
import { match } from "../../domain/result.ts";

/**
 * Turns a result of the core into Effect's `Result`. The failure is the same
 * object, with its `_tag`, so `Effect.catchTag` can pick it out once the
 * result is lifted with `Effect.fromResult`.
 */
export const toResult: <A, E>(result: CoreResult<A, E>) => Result.Result<A, E> =
  /* @__PURE__ */ match({ onSuccess: Result.succeed, onFailure: Result.fail });
