/** A public failure code. */
interface Code {
  readonly code: string;
}

/** A failure may also contain the reason a name was refused. */
export type FailureCodes = Code | (Code & { readonly reason: Code });

const prefix = "Hodos refused the input: ";
const separator = ", ";

/** Writes only the failure codes, with no caller-supplied text. */
export const failureMessage = (failure: FailureCodes): string =>
  prefix + codesOf(failure).join(separator);

const codesOf = (failure: FailureCodes): ReadonlyArray<string> =>
  "reason" in failure ? [failure.code, failure.reason.code] : [failure.code];
