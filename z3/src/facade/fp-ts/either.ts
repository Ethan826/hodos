import type { Either } from "fp-ts/lib/Either.js";
import { left, right } from "fp-ts/lib/Either.js";
import { match } from "../../domain/result.ts";
import type { Result } from "../../domain/result.ts";

/** Turns a result of the core into an `Either`, whose failure has a `_tag`. */
export const toEither: <Data, Failure>(
  result: Result<Data, Failure>,
) => Either<Failure, Data> = /* @__PURE__ */ match({
  onSuccess: right,
  onFailure: left,
});
