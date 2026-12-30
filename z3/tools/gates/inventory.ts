import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Finding, LayerTable } from "./layer-policy.ts";

export function readInventory(root: string, table: LayerTable) {
  const files = new Map<string, string>();
  const findings: Finding[] = [];

  function visit(path: string, tree: "src" | "test", layer?: string): void {
    const stat = lstatSync(join(root, path), { throwIfNoEntry: false });
    if (stat === undefined) {
      return;
    }
    const name = path.split("/").at(-1);
    if (stat.isFile() && name === ".DS_Store") {
      return;
    }
    if (stat.isSymbolicLink()) {
      findings.push({ rule: "symbolic-link", path });
      return;
    }
    if (name?.startsWith(".")) {
      findings.push({ rule: "hidden-entry", path });
      return;
    }
    if (stat.isDirectory()) {
      for (const entry of readdirSync(join(root, path)).sort()) {
        const child = path + "/" + entry;
        if (path === tree) {
          if (!table.has(entry)) {
            // Direct files and links have their own diagnostics.
            const childStat = lstatSync(join(root, child));
            if (childStat.isDirectory() && !entry.startsWith(".")) {
              findings.push({ rule: "undeclared-layer", path: child });
              continue;
            }
          }
          visit(child, tree, table.has(entry) ? entry : undefined);
        } else {
          visit(child, tree, layer);
        }
      }
      return;
    }
    if (stat.isFile() && path === "test/tsconfig.json") {
      return;
    }
    if (!stat.isFile()) {
      findings.push({ rule: "non-regular-file", path });
    } else if (layer === undefined || path.split("/").length < 3) {
      findings.push({ rule: "outside-layer", path });
    } else if (!path.endsWith(".ts") || path.endsWith(".d.ts")) {
      findings.push({ rule: "invalid-source-extension", path });
    } else {
      files.set(path, layer);
    }
  }

  visit("src", "src");
  visit("test", "test");
  return { files, findings };
}
