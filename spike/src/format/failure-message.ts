/** A public failure code. */
interface Code {
  readonly code: string;
}

/** A failure may also contain the reason a name was refused. */
export type FailureCodes = Code | (Code & { readonly reason: Code });

/** How the message of every error of the library begins. */
export const prefix = "Hodos refused the input: ";
/** Stands between two codes of a message. */
export const separator = ", ";

/** Writes only the failure codes, with no caller-supplied text. */
export const failureMessage = (failure: FailureCodes): string =>
  prefix + codesOf(failure).join(separator);

/** The code of a failure, and that of its reason if it has one. */
export const codesOf = (failure: FailureCodes): ReadonlyArray<string> =>
  "reason" in failure ? [failure.code, failure.reason.code] : [failure.code];
