import { isBuiltin } from "node:module";
import type { IDependency, IModule } from "dependency-cruiser";

export const layerNames = [
  "domain",
  "features",
  "format",
  "runtime",
  "program",
  "facade",
];
export const tablePath = "architecture.layers.json";
export const facadePath = "src/facade/index.ts";

/** Each optional adapter: its folder, and the one package it may import. */
const adapters = [
  { folder: "src/facade/effect/", name: "effect" },
  { folder: "src/facade/fp-ts/", name: "fp-ts" },
  { folder: "src/facade/neverthrow/", name: "neverthrow" },
];

export type LayerTable = ReadonlyMap<string, readonly string[]>;
export type Inventory = ReadonlyMap<string, string>;
export type Edge = Pick<
  IDependency,
  | "module"
  | "resolved"
  | "dependencyTypes"
  | "coreModule"
  | "couldNotResolve"
  | "circular"
>
  & Partial<Pick<IDependency, "protocol">>;
export type GraphModule = Pick<IModule, "source"> & {
  readonly dependencies: readonly Edge[];
};

export interface Finding {
  readonly rule: string;
  readonly path: string;
  readonly target?: string;
}

export function parseLayerTable(text: string): LayerTable | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const table = new Map<string, readonly string[]>();
  for (const [layer, targets] of Object.entries(value)) {
    if (!layerNames.includes(layer) || !Array.isArray(targets)) {
      return undefined;
    }
    const edges: string[] = [];
    for (const target of targets) {
      if (
        typeof target !== "string"
        || !layerNames.includes(target)
        || edges.includes(target)
      ) {
        return undefined;
      }
      edges.push(target);
    }
    table.set(layer, edges);
  }
  return table.size === layerNames.length ? table : undefined;
}

// docs/architecture.md permits Format to import Features result types.
const typeOnlyEdges = [{ from: "format", to: "features" }];

export function isTypeOnly(edge: Edge): boolean {
  return (
    edge.dependencyTypes.includes("type-only")
    || edge.dependencyTypes.includes("type-import")
  );
}

function originalSpecifier(edge: Edge): string {
  // The cruiser stores the protocol separately and canonicalizes node:path to path.
  if (edge.protocol && !edge.module.startsWith(edge.protocol)) {
    return edge.protocol + edge.module;
  }
  return edge.module;
}

function importRule(
  table: LayerTable,
  inventory: Inventory,
  path: string,
  from: string,
  edge: Edge,
): string | undefined {
  if (edge.couldNotResolve) {
    return "unresolved-import";
  }
  const to = inventory.get(edge.resolved);
  const test = path.startsWith("test/");
  if (to !== undefined) {
    if (!test && entersAdapter(path, edge.resolved)) {
      return "adapter-import";
    }
    if (!test && edge.resolved.startsWith("test/")) {
      return "forbidden-target";
    }
    if (from !== to && !table.get(from)?.includes(to)) {
      return "forbidden-layer";
    }
    if (
      typeOnlyEdges.some(pair => pair.from === from && pair.to === to)
      && !isTypeOnly(edge)
    ) {
      return "type-only-edge";
    }
    return undefined;
  }
  const specifier = originalSpecifier(edge);
  if (test && permittedTestPackage(specifier, edge)) {
    return undefined;
  }
  if (!test && from === "runtime" && edge.coreModule && isBuiltin(specifier)) {
    return undefined;
  }
  if (permittedAdapterPackage(path, from, specifier, edge)) {
    return undefined;
  }
  return "forbidden-target";
}

/** Whether a source file outside an adapter imports a file of that adapter. */
const entersAdapter = (path: string, resolved: string): boolean =>
  adapters.some(
    ({ folder }) => resolved.startsWith(folder) && !path.startsWith(folder),
  );

/** An adapter's package, in that adapter's files and in the facade tests. */
const permittedAdapterPackage = (
  path: string,
  from: string,
  specifier: string,
  edge: Edge,
): boolean =>
  adapters.some(
    ({ folder, name }) =>
      (path.startsWith(folder)
        || (path.startsWith("test/") && from === "facade"))
      && (specifier === name || specifier.startsWith(name + "/"))
      && ("/" + edge.resolved).includes("/node_modules/" + name + "/"),
  );

/** Test-only packages, admitted by both specifier and resolved target. */
const permittedTestPackage = (specifier: string, edge: Edge): boolean => {
  if (edge.coreModule) {
    return specifier === "node:test" || specifier === "node:assert/strict";
  }
  return (
    specifier === "fast-check"
    && /(?:^|\/)node_modules\/fast-check\//.test(edge.resolved)
  );
};

export function judgeGraph(
  table: LayerTable,
  inventory: Inventory,
  graph: readonly GraphModule[],
): Finding[] {
  const findings: Finding[] = [];
  const isSource = (path: string) => path.startsWith("src/");
  if (![...inventory.keys()].some(isSource)) {
    findings.push({ rule: "empty-inventory", path: "src" });
  }
  if (!inventory.has(facadePath)) {
    findings.push({ rule: "missing-facade", path: facadePath });
  }
  const graphPaths = new Set(graph.map(module => module.source));
  for (const path of inventory.keys()) {
    if (!graphPaths.has(path)) {
      findings.push({ rule: "missing-from-graph", path });
    }
  }
  for (const module of graph) {
    const path = module.source;
    const layer = inventory.get(path);
    if (layer === undefined) {
      findings.push({ rule: "extra-in-graph", path });
      continue;
    }
    for (const edge of module.dependencies) {
      const rule = importRule(table, inventory, path, layer, edge);
      const target = edge.coreModule ? originalSpecifier(edge) : edge.resolved;
      if (rule !== undefined) {
        findings.push({ rule, path, target });
      }
      if (edge.circular) {
        findings.push({ rule: "import-cycle", path, target });
      }
    }
  }
  return findings;
}
