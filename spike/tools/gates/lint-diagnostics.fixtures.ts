import {
  syntax,
  typed,
  loop,
  cast,
  thrown,
  tag,
  outsideTagDiagnostics,
  outsideBracketDiagnostics,
  outsideTemplateDiagnostics,
  missing,
  ambient,
  ambientModule,
  ambientVariable,
  global,
  random,
  locale,
  unbound,
  floating,
} from "./lint-messages.fixtures.ts";
import type { Diagnostic } from "./lint-places.fixtures.ts";
import { localeMembers, restrictedGlobals } from "./lint-places.fixtures.ts";

/** What a row reports, which may depend on where its code is. */
export type ExpectedDiagnostics =
  ReadonlyArray<Diagnostic> | ((place: string) => ReadonlyArray<Diagnostic>);
/** Every diagnostic that each row must report, by row name. */
export const diagnosticsByName: Record<string, ExpectedDiagnostics> = {
  "curried-call": [syntax(2, "Use pipe to apply a curried function.")],
  loop,
  let: [
    [1, "functional/no-let", "Unexpected let, use const instead.", 2],
    [1, "prefer-const", "'x' is never reassigned. Use 'const' instead.", 2],
  ],
  mutate: [
    [1, "functional/immutable-data", "Modifying an array is not allowed.", 2],
  ],
  throw: thrown(1),
  try: [syntax(1, "Use Effect.try / Effect.catchTag, not try/catch.")],
  instanceof: [syntax(1, "Use Match.tag or Schema.is, not instanceof.")],
  index: [syntax(1, "Use Array.head (returns Option) instead of array[0].")],
  cast: [cast(1)],
  nonnull: [typed(1, "no-non-null-assertion", "Forbidden non-null assertion.")],
  async: [
    syntax(1, "No async function in core code."),
    typed(
      1,
      "require-await",
      "Async arrow function 'f' has no 'await' expression.",
    ),
  ],
  json: [
    syntax(
      1,
      "JSON.parse and JSON.stringify throw; use Schema.fromJsonString.",
    ),
  ],
  effect: [
    syntax(
      2,
      "Core code builds Effects; running them belongs to Program or "
        + "the entrypoint. Use Effect.tryPromise, not Effect.promise.",
    ),
  ],
  schema: [
    syntax(
      2,
      "Schema.decode and the Sync, Promise and asserts forms throw "
        + "or reject or are v3 names; use decodeUnknownEffect / "
        + "decodeUnknownResult / decodeUnknownOption.",
    ),
  ],
  literals: [
    syntax(
      2,
      "Schema.Literals takes a named `as const` tuple, not inline "
        + "literals; define a closed vocabulary once with Schema.Enum.",
    ),
  ],
  magic: [typed(1, "no-magic-numbers", "No magic number: 41.")],
  strict: [
    typed(
      1,
      "no-unnecessary-condition",
      "Unnecessary conditional, expected left-hand side of `??` "
        + "operator to be possibly null or undefined.",
    ),
  ],
  "ts-comment": [
    typed(
      1,
      "ban-ts-comment",
      'Use "@ts-expect-error" instead of "@ts-ignore", as '
        + '"@ts-ignore" will do nothing if the following line is '
        + "error-free.",
    ),
  ],
  inline: [
    [
      1,
      null,
      "'/* eslint-disable */' has no effect because you have "
        + "'noInlineConfig' setting in your config.",
      1,
    ],
  ],
  "all-layers": [...loop, cast(2), ...thrown(3)],
  "dot-tag": [tag(2)],
  "nested-tag": [tag(3)],
  "optional-tag": [tag(2)],
  "destructure-tag": [tag(2)],
  "bracket-tag": [
    tag(2),
    typed(2, "dot-notation", '["_tag"] is better written in dot notation.'),
  ],
  "template-tag": [
    tag(2),
    typed(2, "dot-notation", "[`_tag`] is better written in dot notation."),
  ],
  "variable-tag": [tag(3)],
  "outer-tag": [
    syntax(3, "Do not read _tag; use Match.tag or a guard such as Schema.is."),
  ],
  "outside-destructure-tag": outsideTagDiagnostics,
  "outside-computed-destructure-tag": outsideTagDiagnostics,
  "outside-bracket-tag": outsideBracketDiagnostics,
  "outside-template-tag": outsideTemplateDiagnostics,
  "outer-length": [
    syntax(
      1,
      "Use Array.isReadonlyArrayEmpty / "
        + "Array.isReadonlyArrayNonEmpty / Array.length.",
    ),
  ],
  "missing-case": [missing],
  "missing-default": [missing],
  dynamic: [syntax(1, "Dynamic imports are forbidden.")],
  global: [ambientModule],
  module: [ambientModule],
  namespace: [
    ambientModule,
    typed(
      1,
      "no-namespace",
      "ES2015 module syntax is preferred over namespaces.",
    ),
  ],
  "ambient-function": [ambient],
  "ambient-class": [ambient],
  "ambient-enum": [ambient],
  "ambient-variable": [ambientVariable],
  "mixed-brand": [ambientVariable],
  ...Object.fromEntries(
    restrictedGlobals.map(name => ["global-" + name, [global(1, name)]]),
  ),
  random: [random],
  "random-bracket": [
    random,
    typed(1, "dot-notation", '["random"] is better written in dot notation.'),
  ],
  "random-destructure": [random],
  "random-template": [
    random,
    typed(1, "dot-notation", "[`random`] is better written in dot notation."),
  ],
  "random-alias": [random],
  "random-sequence": [random],
  "random-default": [unbound, random],
  "random-reflect": [global(1, "Reflect"), random],
  "intl-constructor": [global(1, "Intl")],
  ...Object.fromEntries(
    localeMembers.flatMap(name => [
      [name + "-dot", [locale(1, name)]],
      [
        name + "-bracket",
        [
          locale(1, name),
          typed(
            1,
            "dot-notation",
            `["${name}"] is better written in dot notation.`,
          ),
        ],
      ],
      [
        name + "-template",
        [
          locale(1, name),
          typed(
            1,
            "dot-notation",
            `[\`${name}\`] is better written in dot notation.`,
          ),
        ],
      ],
      [name + "-destructure", [locale(2, name)]],
    ]),
  ),
  "inline-type": [
    typed(
      1,
      "no-import-type-side-effects",
      "TypeScript will only remove the inline type specifiers which "
        + "will leave behind a side effect import at runtime. Convert "
        + "this to a top-level type qualifier to properly remove the "
        + "entire import.",
    ),
  ],
  floating: [floating],
  void: [floating],
  "test-throw-cast": [cast(1), ...thrown(2)],
};
