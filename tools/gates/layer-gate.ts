import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { cruise } from "dependency-cruiser";
import { readInventory } from "./inventory.ts";
import {
  isTypeOnly,
  judgeGraph,
  parseLayerTable,
  tablePath,
} from "./layer-policy.ts";
import type { Finding, GraphModule } from "./layer-policy.ts";
import { inspectSyntax } from "./source-syntax.ts";

export interface GateResult {
  readonly findings: readonly Finding[];
  readonly files: number;
  readonly edges: number;
}

export async function runGate(directory: string): Promise<GateResult> {
  const root = realpathSync.native(directory);
  let table;
  try {
    table = parseLayerTable(readFileSync(join(root, tablePath), "utf8"));
  } catch {
    table = undefined;
  }
  if (table === undefined) {
    return {
      findings: [{ rule: "invalid-layer-table", path: tablePath }],
      files: 0,
      edges: 0,
    };
  }
  const inventory = readInventory(root, table);
  if (inventory.findings.length > 0) {
    return { findings: inventory.findings, files: 0, edges: 0 };
  }
  const findings: Finding[] = [];
  const graph: GraphModule[] = [];
  if (inventory.files.size > 0) {
    const hasFiles = (tree: string) => {
      const belongsToTree = (path: string) => path.startsWith(tree + "/");
      return [...inventory.files.keys()].some(belongsToTree);
    };
    const roots = ["src", "test"].filter(hasFiles);
    const result = await cruise(
      roots,
      {
        baseDir: root,
        tsPreCompilationDeps: true,
        doNotFollow: "^(?!(src|test)/)",
        skipAnalysisNotInRules: false,
        detectImportsInAmbientModules: true,
        detectJSDocImports: true,
        detectProcessBuiltinModuleCalls: true,
        enhancedResolveOptions: {
          exportsFields: ["exports"],
          conditionNames: ["import", "require", "node", "default", "types"],
        },
      },
      { bustTheCache: true },
    );
    if (typeof result.output === "string") {
      throw new Error("dependency-cruiser did not return a graph");
    }
    for (const module of result.output.modules) {
      // The graph includes terminal placeholders for external or unresolved targets.
      if (module.followable === false) {
        continue;
      }
      const syntax = inspectSyntax(
        module.source,
        readFileSync(join(root, module.source), "utf8"),
      );
      findings.push(...syntax.findings);
      const valueSpecifiers = new Set(
        module.dependencies
          .filter(edge => !isTypeOnly(edge))
          .map(edge => edge.module),
      );
      const dependencies = module.dependencies.map(edge => {
        // The cruiser can coalesce type-import and dynamic-import edges. It also
        // labels empty named lists and default-plus-inline-type imports type-only.
        if (
          isTypeOnly(edge)
          && syntax.runtimeSpecifiers.has(edge.module)
          && !valueSpecifiers.has(edge.module)
        ) {
          return {
            ...edge,
            dependencyTypes: edge.dependencyTypes.filter(
              type => type !== "type-only" && type !== "type-import",
            ),
          };
        }
        return edge;
      });
      graph.push({ source: module.source, dependencies });
    }
  }
  findings.push(...judgeGraph(table, inventory.files, graph));
  return {
    findings,
    files: graph.length,
    edges: graph.reduce(
      (count, module) => count + module.dependencies.length,
      0,
    ),
  };
}
