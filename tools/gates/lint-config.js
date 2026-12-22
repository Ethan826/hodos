import { readFileSync, realpathSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { parseLayerTable, tablePath } from "./layer-policy.ts"
import { verifyLock } from "./vendor-lock.ts"

const core = ["domain", "features"]
const coreFiles = core.map(layer => `src/${layer}/**/*.ts`)
const tag = "MemberExpression[property.name='_tag']"
const length = "MemberExpression[property.name='length']:not(CallExpression > .callee)"
const asyncSelectors = [
  "NewExpression[callee.name='Promise']",
  "MemberExpression[object.name='Promise']",
  "TSTypeReference[typeName.name='Promise']",
  "AwaitExpression",
  "FunctionDeclaration[async=true]",
  "FunctionExpression[async=true]",
  "ArrowFunctionExpression[async=true]",
]

function exactlyOne(items, predicate, label) {
  const matches = items.filter(predicate)
  if (matches.length !== 1) throw new Error(`Expected one ${label}, got ${matches.length}`)
  return matches[0]
}

function withoutSelectors(setting, selectors) {
  for (const selector of selectors) {
    exactlyOne(setting, entry => entry.selector === selector, selector)
  }
  return setting.filter(entry => !selectors.includes(entry.selector))
}

const ban = (selector, message) => ({ selector, message })
const tagMessage = "Read _tag only as the discriminant of a switch."
const fieldGuardMessage =
  'Do not read _tag; use a field guard such as "success" in result'
const guardMessage = fieldGuardMessage + "."
const facadeGuardMessage = fieldGuardMessage
  + ", Match.tag or a guard such as Schema.is."
const computedTag = "MemberExpression[computed=true]:matches("
  + "[property.value='_tag'], [property.type='TemplateLiteral']"
  + "[property.expressions.length=0][property.quasis.0.value.cooked='_tag'])"
const destructuredTag = "ObjectPattern > Property:matches("
  + "[key.name='_tag'], [key.value='_tag'], [key.type='TemplateLiteral']"
  + "[key.expressions.length=0][key.quasis.0.value.cooked='_tag'])"
const guardTagBans = (message) => [
  ban(computedTag, message),
  ban(destructuredTag, message),
]
const dynamicImportBan = ban("ImportExpression", "Dynamic imports are forbidden.")
const sourceBans = [
  dynamicImportBan,
  ban("TSModuleDeclaration", "Ambient modules, global declarations and namespaces are forbidden."),
  ban(":matches(TSDeclareFunction[declare=true], ClassDeclaration[declare=true], TSEnumDeclaration[declare=true])",
    "Ambient declarations are forbidden."),
  ban("VariableDeclaration[declare=true] > VariableDeclarator:not(VariableDeclaration[kind='const'] > VariableDeclarator[id.type='Identifier'][id.typeAnnotation.typeAnnotation.type='TSTypeOperator'][id.typeAnnotation.typeAnnotation.operator='unique'][id.typeAnnotation.typeAnnotation.typeAnnotation.type='TSSymbolKeyword'])",
    "Ambient variables are forbidden except unique symbol brands."),
]
const coreBans = [
  ban("MemberExpression[computed=false][property.name='_tag']:not(SwitchStatement > .discriminant)[optional=false]", tagMessage),
  ban("MemberExpression[computed=false][property.name='_tag'][optional=true]", tagMessage),
  ban("MemberExpression[computed=true]:matches([property.name='_tag'], [property.value='_tag'], [property.type='TemplateLiteral'][property.expressions.length=0][property.quasis.0.value.cooked='_tag'])", tagMessage),
  ban(destructuredTag, tagMessage),
]

export function adaptConfig(config, limits) {
  const removed = exactlyOne(config, item => item.rules && Object.hasOwn(item.rules, "no-restricted-properties"), "native properties object")
  const base = exactlyOne(config, item => item.files?.includes("**/*.ts") && item.rules?.["no-restricted-syntax"], "base syntax object")
  const tests = exactlyOne(config, item => item.files?.includes("test/**/*.ts") && item.rules?.["no-restricted-syntax"], "test syntax object")
  const baseSyntax = base.rules["no-restricted-syntax"]
  const coreSyntax = withoutSelectors(baseSyntax, [tag, length])
  const testSyntax = withoutSelectors(tests.rules["no-restricted-syntax"], asyncSelectors)
  return [
    ...config.filter(item => item !== removed).map(item => item === tests
      ? { ...item, rules: { ...item.rules, "no-restricted-syntax": [
        ...testSyntax, dynamicImportBan, ...guardTagBans(guardMessage),
      ] } }
      : item),
    { files: ["src/**/*.ts", "test/**/*.ts"], rules: {
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { considerDefaultExhaustiveForUnions: false }],
      "@typescript-eslint/no-floating-promises": ["error", { ignoreVoid: false }],
      "@typescript-eslint/no-import-type-side-effects": "error",
    } },
    { files: ["src/**/*.ts"], rules: {
      "no-restricted-syntax": [
        ...baseSyntax, ...sourceBans, ...guardTagBans(guardMessage),
      ],
    } },
    { files: ["src/facade/**/*.ts"], rules: {
      "no-restricted-syntax": [
        ...baseSyntax, ...sourceBans, ...guardTagBans(facadeGuardMessage),
      ],
    } },
    { files: ["test/facade/**/*.ts"], rules: {
      "no-restricted-syntax": [
        ...testSyntax, dynamicImportBan, ...guardTagBans(facadeGuardMessage),
      ],
    } },
    { files: coreFiles, rules: {
      "no-restricted-syntax": [...coreSyntax, ...sourceBans, ...coreBans],
      "no-restricted-globals": ["error", "globalThis", "eval", "Function", "Date", "Math", "Reflect", "Intl", "Set", "Map", "WeakSet", "WeakMap"],
      "no-restricted-properties": ["error", ...[
        "localeCompare", "toLocaleUpperCase", "toLocaleLowerCase", "toLocaleString",
      ].map(property => ({ property }))],
    } },
    ...limits.filter(item => item.files).map(item => ({
      ...item,
      files: item.files.filter(file => file.startsWith("src/") || file.startsWith("test/")),
    })),
  ]
}

export async function buildLintConfig(projectRoot, vendorRoot = projectRoot) {
  verifyLock(vendorRoot)
  const layers = parseLayerTable(readFileSync(join(projectRoot, tablePath), "utf8"))
  if (!layers) throw new Error("Invalid architecture layer table")
  const vendor = join(vendorRoot, "tools/vendor")
  const { buildConfig } = await import(pathToFileURL(join(vendor, "skills-lint/eslint.rules.js")).href)
  const { buildLimitsConfig } = await import(pathToFileURL(join(vendor, "tarlatan-limits/eslint.limits.rules.js")).href)
  return adaptConfig(buildConfig({
    tsconfigRootDir: realpathSync(projectRoot),
    layers: Object.fromEntries(layers),
    coreLayers: core,
    project: ["./tsconfig.json", "./test/tsconfig.json"],
  }), buildLimitsConfig())
}
