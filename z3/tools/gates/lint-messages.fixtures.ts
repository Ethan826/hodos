import type { Diagnostic } from "./lint-places.fixtures.ts";
import { facadePlaces } from "./lint-places.fixtures.ts";

export const syntax = (line: number, message: string): Diagnostic => [
  line,
  "no-restricted-syntax",
  message,
  2,
];
export const typed = (
  line: number,
  rule: string,
  message: string,
): Diagnostic => [line, "@typescript-eslint/" + rule, message, 2];
export const loop: Array<Diagnostic> = [
  syntax(1, "Use Array.map / filter / Effect.forEach, not for."),
  [
    1,
    "functional/no-loop-statements",
    "Unexpected loop, use map or reduce instead.",
    2,
  ],
];
export const cast = (line: number) =>
  typed(line, "consistent-type-assertions", "Do not use any type assertions.");
export const thrown = (line: number): Array<Diagnostic> => [
  syntax(line, "Use Effect.fail with a tagged error, not throw."),
  [
    line,
    "functional/no-throw-statements",
    "Unexpected throw, throwing exceptions is not functional.",
    2,
  ],
];
export const tag = (line: number) =>
  syntax(line, "Read _tag only as the discriminant of a switch.");
export const outsideTag = (place: string) =>
  syntax(
    2,
    facadePlaces.includes(place)
      ? 'Do not read _tag; use a field guard such as "success" in result, '
          + "Match.tag or a guard such as Schema.is."
      : 'Do not read _tag; use a field guard such as "success" in result.',
  );
export const outsideTagDiagnostics = (place: string) => [outsideTag(place)];
export const outsideBracketDiagnostics = (place: string) => [
  outsideTag(place),
  typed(2, "dot-notation", '["_tag"] is better written in dot notation.'),
];
export const outsideTemplateDiagnostics = (place: string) => [
  outsideTag(place),
  typed(2, "dot-notation", "[`_tag`] is better written in dot notation."),
];
export const missing = typed(
  2,
  "switch-exhaustiveness-check",
  'Switch is not exhaustive. Cases not matched: "B"',
);
export const ambient = syntax(1, "Ambient declarations are forbidden.");
export const ambientModule = syntax(
  1,
  "Ambient modules, global declarations and namespaces are forbidden.",
);
export const ambientVariable = syntax(
  1,
  "Ambient variables are forbidden except unique symbol brands.",
);
export const global = (line: number, name: string): Diagnostic => [
  line,
  "no-restricted-globals",
  `Unexpected use of '${name}'.`,
  2,
];
export const random = global(1, "Math");
export const locale = (line: number, name: string): Diagnostic => [
  line,
  "no-restricted-properties",
  `'${name}' is restricted from being used.`,
  2,
];
export const unbound = typed(
  1,
  "unbound-method",
  "A method that is not declared with `this: void` may cause "
    + "unintentional scoping of `this` when separated from its "
    + "object.\nConsider using an arrow function or explicitly "
    + "`.bind()`ing the method to avoid calling the method with an "
    + "unintended `this` value. \nIf a function does not access "
    + "`this`, it can be annotated with `this: void`.",
);
export const floating = typed(
  1,
  "no-floating-promises",
  "Promises must be awaited, end with a call to .catch, or end "
    + "with a call to .then with a rejection handler.",
);
