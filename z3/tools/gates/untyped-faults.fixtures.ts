/**
 * The fp-ts provider supplies path functions to a `Reader`, a function that
 * waits for its environment. An application supplies it at startup. A wrong
 * provider is a setup mistake, like a missing Effect layer, and has no Hodos
 * failure code.
 *
 * The gate also fails when one of these findings no longer occurs.
 */
export const permanentExceptions: ReadonlyArray<string> = [
  "parse",
  "parseLenient",
  "render",
].map(
  name =>
    `./fp-ts.native.${name}, provider: threw TypeError for 47 values, `
    + "such as value 0 (undefined)",
);
