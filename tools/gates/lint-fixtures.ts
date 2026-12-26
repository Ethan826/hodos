import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { TestContext } from "node:test";

export const repository = realpathSync.native(
  join(import.meta.dirname, "../.."),
);
export const facade = "src/facade/index.ts";

export function fixtureProject(
  context: TestContext,
  files: Readonly<Record<string, string>>,
  omitTestConfig = false,
) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "hodos-lint-")));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const config = pathToFileURL(
    join(repository, "tools/gates/lint-config.js"),
  ).href;
  const contents = {
    "package.json": '{"type":"module"}',
    "architecture.layers.json": readFileSync(
      join(repository, "architecture.layers.json"),
      "utf8",
    ),
    "tsconfig.json": JSON.stringify({
      extends: join(repository, "tsconfig.json"),
      include: ["src/**/*.ts", "fixture-types.d.ts"],
    }),
    ...(omitTestConfig
      ? {}
      : {
          "test/tsconfig.json": JSON.stringify({
            extends: join(repository, "test/tsconfig.json"),
            compilerOptions: {
              typeRoots: [join(repository, "node_modules/@types")],
            },
            include: ["../src/**/*.ts", "**/*.ts", "../fixture-types.d.ts"],
          }),
        }),
    "eslint.config.js": `import { buildLintConfig } from ${JSON.stringify(config)}
export default await buildLintConfig(import.meta.dirname, ${JSON.stringify(repository)})
`,
    [facade]: "export {}",
    ...files,
  };
  for (const [path, code] of Object.entries(contents)) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, code);
  }
  return root;
}
