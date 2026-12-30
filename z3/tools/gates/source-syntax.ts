import ts from "typescript";
import type { Finding } from "./layer-policy.ts";

export function inspectSyntax(path: string, text: string) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const findings: Finding[] = source.referencedFiles.map(reference => ({
    rule: "triple-slash-path",
    path,
    target: reference.fileName,
  }));
  for (const [kind, references] of [
    ["lib", source.libReferenceDirectives],
    ["types", source.typeReferenceDirectives],
  ] satisfies Array<[string, readonly ts.FileReference[]]>) {
    for (const reference of references) {
      findings.push({
        rule: "triple-slash-" + kind,
        path,
        target: reference.fileName,
      });
    }
  }
  const runtimeSpecifiers = new Set<string>();

  function visit(node: ts.Node): void {
    if (
      ts.isImportDeclaration(node)
      && ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const target = node.moduleSpecifier.text;
      const clause = node.importClause;
      if (!clause?.isTypeOnly) {
        runtimeSpecifiers.add(target);
        const bindings = clause?.namedBindings;
        if (
          !clause?.name
          && bindings
          && ts.isNamedImports(bindings)
          && bindings.elements.length > 0
          && bindings.elements.every(element => element.isTypeOnly)
        ) {
          findings.push({ rule: "inline-type-only", path, target });
        }
      }
    }
    if (
      ts.isExportDeclaration(node)
      && !node.isTypeOnly
      && node.moduleSpecifier
      && ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const target = node.moduleSpecifier.text;
      runtimeSpecifiers.add(target);
      const clause = node.exportClause;
      if (
        clause
        && ts.isNamedExports(clause)
        && clause.elements.length > 0
        && clause.elements.every(element => element.isTypeOnly)
      ) {
        findings.push({ rule: "inline-type-only", path, target });
      }
    }
    if (
      ts.isCallExpression(node)
      && node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteralLike(argument)) {
        runtimeSpecifiers.add(argument.text);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { findings, runtimeSpecifiers };
}
