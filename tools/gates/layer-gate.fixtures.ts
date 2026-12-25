import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { runGate } from "./layer-gate.ts";
import type { Finding } from "./layer-policy.ts";

export const tableText = readFileSync(
  new URL("../../architecture.layers.json", import.meta.url),
  "utf8",
);
export const facade = "src/facade/index.ts";
export const domain = "src/domain/example.ts";
export const format = "src/format/example.ts";
export const features = "src/features/target.ts";
export const targetCode =
  "export type T = string; export const value = 1; export default value";
export type Files = Readonly<Record<string, string>>;

interface ProjectOptions {
  readonly omitFacade?: boolean;
  readonly table?: string;
  readonly setup?: (root: string) => void;
}

/** Writes a fixture project with a facade, unless the options omit it. */
export const project = (
  context: TestContext,
  files: Files,
  options: ProjectOptions = {},
): string => {
  const root = mkdtempSync(join(tmpdir(), "hodos-layer-gate-"));
  context.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  mkdirSync(join(root, "src"));
  const contents = {
    "architecture.layers.json": options.table ?? tableText,
    "package.json": JSON.stringify({
      name: "fixture",
      type: "module",
      dependencies: {
        effect: "1.0.0",
        "fp-ts": "1.0.0",
        neverthrow: "1.0.0",
        other: "1.0.0",
      },
    }),
    ...(options.omitFacade ? {} : { [facade]: targetCode }),
    ...files,
  };
  for (const [path, code] of Object.entries(contents)) {
    const destination = join(root, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, code);
  }
  options.setup?.(root);
  return root;
};

/** Runs the layer gate on a fixture project and compares its findings. */
export const checkProject = async (
  context: TestContext,
  files: Files,
  expected: ReadonlyArray<Finding>,
  options?: ProjectOptions,
): Promise<void> => {
  const result = await runGate(project(context, files, options));
  assert.deepEqual(result.findings, expected);
};

/** The finding for one import. */
export const edge = (rule: string, path: string, target: string): Finding => ({
  rule,
  path,
  target,
});

/** Pairs of strings, such as a statement and its corrected twin. */
export type Pairs = Array<[string, string]>;

/** Packages installed in layer-gate fixtures. */
export const packageFiles: Files = {
  "node_modules/fp-ts/package.json":
    '{"name":"fp-ts","version":"1.0.0","main":"./index.js"}',
  "node_modules/fp-ts/index.js": targetCode,
  "node_modules/neverthrow/package.json":
    '{"name":"neverthrow","version":"1.0.0","main":"./index.js"}',
  "node_modules/neverthrow/index.js": targetCode,
  "node_modules/effect/package.json": JSON.stringify({
    name: "effect",
    version: "1.0.0",
    type: "module",
    exports: { ".": "./dist/index.js", "./Combiner": "./dist/Combiner.js" },
  }),
  "node_modules/effect/dist/index.js": "export const value = 1",
  "node_modules/effect/dist/Combiner.js": "export const value = 1",
  "node_modules/other/package.json": JSON.stringify({
    name: "other",
    version: "1.0.0",
    type: "module",
    main: "./index.js",
  }),
  "node_modules/other/index.js": "export const value = 1",
};
