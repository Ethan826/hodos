import type { Either } from "fp-ts/lib/Either.js";
import type { Path } from "../../domain/path.ts";
import type { Anchor, Endpoint, Target } from "../../domain/target.ts";
import type { InvalidPath } from "../../format/invalid-path.ts";
import type { Reader } from "../../format/parse.ts";
import { toEither } from "./either.ts";

/** Takes the text last, so that a pipe can supply it. */
export const readWith =
  <T extends Target>(read: Reader<T>) =>
  <A extends Anchor, E extends Endpoint<T>>(anchor: A, endpoint: E) =>
  (text: string): Either<InvalidPath<T>, Path<T, A, E>> =>
    toEither(read(anchor, endpoint, text));
