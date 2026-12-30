import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseLayerTable, tablePath } from "./layer-policy.ts";
import { verifyLock } from "./vendor-lock.ts";

/** The gate tests and their fixtures, which follow the rules of `test`. */
export const gateTestFiles = [
  "tools/gates/**/*.test.ts",
  "tools/gates/**/*.fixtures.ts",
];
const testFiles = ["test/**/*.ts", ...gateTestFiles];

/**
 * The lines that a test file may have. Prettier gives each entry of a table
 * its own lines, so a table of cases needs more room than source code.
 */
const maxTestLines = 350;

const core = ["domain", "features"];
const coreFiles = core.map(layer => `src/${layer}/**/*.ts`);
const tag = "MemberExpression[property.name='_tag']";
const throwStatement = "ThrowStatement";
const length =
  "MemberExpression[property.name='length']:not(CallExpression > .callee)";
const asyncSelectors = [
  "NewExpression[callee.name='Promise']",
  "MemberExpression[object.name='Promise']",
  "TSTypeReference[typeName.name='Promise']",
  "AwaitExpression",
  "FunctionDeclaration[async=true]",
  "FunctionExpression[async=true]",
  "ArrowFunctionExpression[async=true]",
];

/** The platform state, mutable collections and memory the core refuses. */
const restrictedGlobals = [
  "globalThis",
  "eval",
  "Function",
  "Date",
  "Math",
  "Reflect",
  "Intl",
  "Set",
  "Map",
  "WeakSet",
  "WeakMap",
  "WeakRef",
  "FinalizationRegistry",
  "SharedArrayBuffer",
  "Atomics",
  "ArrayBuffer",
  "DataView",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float16Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
];

function exactlyOne(items, predicate, label) {
  const matches = items.filter(predicate);
  if (matches.length !== 1)
    throw new Error(`Expected one ${label}, got ${matches.length}`);
  return matches[0];
}

function withoutSelectors(setting, selectors) {
  for (const selector of selectors) {
    exactlyOne(setting, entry => entry.selector === selector, selector);
  }
  return setting.filter(entry => !selectors.includes(entry.selector));
}

const ban = (selector, message) => ({ selector, message });
const tagMessage = "Read _tag only as the discriminant of a switch.";
const fieldGuardMessage =
  'Do not read _tag; use a field guard such as "success" in result';
const guardMessage = fieldGuardMessage + ".";
const facadeGuardMessage =
  fieldGuardMessage + ", Match.tag or a guard such as Schema.is.";
const computedTag =
  "MemberExpression[computed=true]:matches("
  + "[property.value='_tag'], [property.type='TemplateLiteral']"
  + "[property.expressions.length=0][property.quasis.0.value.cooked='_tag'])";
const destructuredTag =
  "ObjectPattern > Property:matches("
  + "[key.name='_tag'], [key.value='_tag'], [key.type='TemplateLiteral']"
  + "[key.expressions.length=0][key.quasis.0.value.cooked='_tag'])";
const guardTagBans = message => [
  ban(computedTag, message),
  ban(destructuredTag, message),
];
const dynamicImportBan = ban(
  "ImportExpression",
  "Dynamic imports are forbidden.",
);
/** Effect's own signatures ask for such calls, as in `Effect.fn("name")(...)`. */
const curriedCallBan = ban(
  "CallExpression > CallExpression.callee",
  "Use pipe to apply a curried function.",
);
/** Windows can give a short name, such as RUNNER~1, for a part of a path. */
const shortNameBan = ban(
  "CallExpression:matches("
    + "[callee.name='realpathSync'], [callee.property.name='realpathSync'])",
  "Use realpathSync.native, which also expands a short Windows name.",
);
const adapterSourceBans = [
  dynamicImportBan,
  ban(
    "TSModuleDeclaration",
    "Ambient modules, global declarations and namespaces are forbidden.",
  ),
  ban(
    ":matches(TSDeclareFunction[declare=true], ClassDeclaration[declare=true], TSEnumDeclaration[declare=true])",
    "Ambient declarations are forbidden.",
  ),
  ban(
    "VariableDeclaration[declare=true] > VariableDeclarator:not(VariableDeclaration[kind='const'] > VariableDeclarator[id.type='Identifier'][id.typeAnnotation.typeAnnotation.type='TSTypeOperator'][id.typeAnnotation.typeAnnotation.operator='unique'][id.typeAnnotation.typeAnnotation.typeAnnotation.type='TSSymbolKeyword'])",
    "Ambient variables are forbidden except unique symbol brands.",
  ),
];
const sourceBans = [curriedCallBan, ...adapterSourceBans];

/**
 * The one file that waits for the promises of a caller. It needs these forms,
 * a variable and an array that it fills. The owner approved it for this path
 * and no other.
 */
const promiseFile = "src/facade/zipper/promises.ts";
const promiseSelectors = [
  "ForOfStatement",
  "MemberExpression[object.name='Promise']",
  "TSTypeReference[typeName.name='Promise']",
  "AwaitExpression",
  "ArrowFunctionExpression[async=true]",
];

/**
 * The one file that adds the zipper to the types of fp-ts, which its instances
 * need. The owner approved it for this path, and for that module only.
 */
const registrationFile = "src/facade/fp-ts/zipper/instances.ts";
const moduleSelector = "TSModuleDeclaration";
const registrationBans = sourceBans.map(entry =>
  entry.selector === moduleSelector
    ? ban(
        "TSModuleDeclaration:not([id.type='Literal'][id.value='fp-ts/HKT.js'])",
        entry.message,
      )
    : entry,
);
const coreBans = [
  ban(
    "MemberExpression[computed=false][property.name='_tag']:not(SwitchStatement > .discriminant)[optional=false]",
    tagMessage,
  ),
  ban(
    "MemberExpression[computed=false][property.name='_tag'][optional=true]",
    tagMessage,
  ),
  ban(
    "MemberExpression[computed=true]:matches([property.name='_tag'], [property.value='_tag'], [property.type='TemplateLiteral'][property.expressions.length=0][property.quasis.0.value.cooked='_tag'])",
    tagMessage,
  ),
  ban(destructuredTag, tagMessage),
];

const allowedThrow = [
  "[argument.type='NewExpression']",
  "[argument.callee.type='Identifier'][argument.callee.name='Error']",
  "[argument.arguments.length=2]",
  "[argument.arguments.0.type='Identifier'][argument.arguments.0.name='message']",
  "[argument.arguments.1.type='ObjectExpression']",
  "[argument.arguments.1.properties.length=1]",
  "[argument.arguments.1.properties.0.type='Property']",
  "[argument.arguments.1.properties.0.computed=false]",
  "[argument.arguments.1.properties.0.shorthand=true]",
  "[argument.arguments.1.properties.0.key.name='cause']",
  "[argument.arguments.1.properties.0.value.name='cause']",
].join("");

export function adaptConfig(config, limits) {
  const removed = exactlyOne(
    config,
    item => item.rules && Object.hasOwn(item.rules, "no-restricted-properties"),
    "native properties object",
  );
  const base = exactlyOne(
    config,
    item =>
      item.files?.includes("**/*.ts") && item.rules?.["no-restricted-syntax"],
    "base syntax object",
  );
  const tests = exactlyOne(
    config,
    item =>
      item.files?.includes("test/**/*.ts")
      && item.rules?.["no-restricted-syntax"],
    "test syntax object",
  );
  const baseSyntax = base.rules["no-restricted-syntax"];
  const coreSyntax = withoutSelectors(baseSyntax, [tag, length]);
  const formatSyntax = withoutSelectors(baseSyntax, [tag]);
  const throwingSyntax = withoutSelectors(baseSyntax, [throwStatement]);
  const throwMessage = exactlyOne(
    baseSyntax,
    item => item.selector === throwStatement,
    throwStatement,
  ).message;
  const testSyntax = withoutSelectors(
    tests.rules["no-restricted-syntax"],
    asyncSelectors,
  );
  const testBans = [
    ...testSyntax,
    dynamicImportBan,
    ...guardTagBans(guardMessage),
  ];
  return [
    ...config
      .filter(item => item !== removed)
      .map(item =>
        item === tests
          ? {
              ...item,
              rules: {
                ...item.rules,
                "no-restricted-syntax": testBans,
              },
            }
          : item,
      ),
    {
      files: gateTestFiles,
      rules: {
        "no-restricted-syntax": [...testBans, shortNameBan],
      },
    },
    {
      files: ["src/**/*.ts", ...testFiles],
      rules: {
        "@typescript-eslint/switch-exhaustiveness-check": [
          "error",
          { considerDefaultExhaustiveForUnions: false },
        ],
        "@typescript-eslint/no-floating-promises": [
          "error",
          { ignoreVoid: false },
        ],
        "@typescript-eslint/no-import-type-side-effects": "error",
      },
    },
    {
      files: ["src/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          ...baseSyntax,
          ...sourceBans,
          ...guardTagBans(guardMessage),
        ],
      },
    },
    {
      files: ["src/facade/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          ...baseSyntax,
          ...sourceBans,
          ...guardTagBans(facadeGuardMessage),
        ],
      },
    },
    {
      files: [promiseFile],
      rules: {
        "functional/no-let": "off",
        "functional/no-loop-statements": "off",
        "functional/immutable-data": "off",
        "no-restricted-syntax": [
          ...withoutSelectors(baseSyntax, promiseSelectors),
          ...sourceBans,
          ...guardTagBans(facadeGuardMessage),
        ],
      },
    },
    {
      files: [registrationFile],
      rules: {
        "no-restricted-syntax": [
          ...baseSyntax,
          ...registrationBans,
          ...guardTagBans(facadeGuardMessage),
        ],
      },
    },
    {
      files: ["src/facade/effect/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          ...baseSyntax,
          ...adapterSourceBans,
          ...guardTagBans(facadeGuardMessage),
        ],
      },
    },
    {
      files: ["src/format/public-failure.ts"],
      rules: {
        "no-restricted-syntax": [...formatSyntax, ...sourceBans, ...coreBans],
      },
    },
    {
      files: ["src/facade/throwing.ts"],
      rules: {
        "functional/no-throw-statements": "off",
        "no-restricted-syntax": [
          ...throwingSyntax,
          ...sourceBans,
          ...guardTagBans(facadeGuardMessage),
          ban(throwStatement + ":not(" + allowedThrow + ")", throwMessage),
        ],
      },
    },
    {
      files: ["test/facade/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          ...testSyntax,
          dynamicImportBan,
          ...guardTagBans(facadeGuardMessage),
        ],
      },
    },
    {
      files: coreFiles,
      rules: {
        "no-restricted-syntax": [...coreSyntax, ...sourceBans, ...coreBans],
        "no-restricted-globals": ["error", ...restrictedGlobals],
        "no-restricted-properties": [
          "error",
          ...[
            "localeCompare",
            "toLocaleUpperCase",
            "toLocaleLowerCase",
            "toLocaleString",
          ].map(property => ({ property })),
        ],
      },
    },
    ...limits
      .filter(item => item.files)
      .map(item => ({
        ...item,
        files: item.files.flatMap(file =>
          file.startsWith("test/")
            ? [file, ...gateTestFiles]
            : file.startsWith("src/")
              ? [file]
              : [],
        ),
      })),
    {
      files: testFiles,
      rules: {
        "max-lines": [
          "error",
          { max: maxTestLines, skipBlankLines: false, skipComments: false },
        ],
      },
    },
  ];
}

export async function buildLintConfig(projectRoot, vendorRoot = projectRoot) {
  verifyLock(vendorRoot);
  const layers = parseLayerTable(
    readFileSync(join(projectRoot, tablePath), "utf8"),
  );
  if (!layers) throw new Error("Invalid architecture layer table");
  const vendor = join(vendorRoot, "tools/vendor");
  const { buildConfig } = await import(
    pathToFileURL(join(vendor, "skills-lint/eslint.rules.js")).href
  );
  const { buildLimitsConfig } = await import(
    pathToFileURL(join(vendor, "tarlatan-limits/eslint.limits.rules.js")).href
  );
  return adaptConfig(
    buildConfig({
      tsconfigRootDir: realpathSync.native(projectRoot),
      layers: Object.fromEntries(layers),
      coreLayers: core,
      testFiles,
      project: [
        "./tsconfig.json",
        "./test/tsconfig.json",
        "./tools/gates/tsconfig.json",
      ],
    }),
    buildLimitsConfig(),
  );
}
