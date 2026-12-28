import type { Digit, Letter } from "../domain/route-name-types.ts";

/** The characters that Hodos never escapes, in a path or in a query. */
type Unescaped = Letter | Digit | "-" | "." | "_" | "~";

/**
 * The type of a text once it is written in a URL. A text such as `"a b"` is
 * written `a%20b`, so its own type would be false, and `string` stands for
 * it. The type is built again from the characters that were checked. What
 * has no known characters, such as `Uppercase<string>`, gives `string`.
 * TypeScript allows about 1,000 characters.
 */
export type Written<
  Text extends string,
  Done extends string = "",
> = Text extends `${infer First}${infer Rest}`
  ? First extends Unescaped
    ? Written<Rest, `${Done}${First}`>
    : string
  : Text extends ""
    ? Done
    : string;
