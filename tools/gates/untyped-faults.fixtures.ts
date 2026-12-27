/**
 * The findings that stay. The provider of the fp-ts entry gives the path
 * functions to a `Reader`, a program that waits for its environment. An
 * application passes it once, where the program starts, and it is no path,
 * name or text. So a wrong provider is a mistake in the setup, like a missing
 * layer of Effect, and it has no failure code.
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
