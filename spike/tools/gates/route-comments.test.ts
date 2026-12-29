import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";
import { peers, routeAdapters } from "./package.fixtures.ts";

const folders = ["routes", ...routeAdapters];
const fileOf = (folder: string) =>
  join(repository, "src/facade", folder, "index.ts");

const { options } = projectConfig("tsconfig.json");
const program = ts.createProgram(folders.map(fileOf), options);
const checker = program.getTypeChecker();

/** What an entry exports, by name. */
const exportsOf = (folder: string) => {
  const source = program.getSourceFile(fileOf(folder));
  assert.ok(source !== undefined);
  const module = checker.getSymbolAtLocation(source);
  assert.ok(module !== undefined);
  return checker.getExportsOfModule(module);
};

const entries = folders.map(folder => ({ folder, symbols: exportsOf(folder) }));
const namesOf = (symbols: ReadonlyArray<ts.Symbol>) =>
  symbols.map(symbol => symbol.getName());

/** Every name that some entry for routes exports. */
const known = [...new Set(entries.flatMap(entry => namesOf(entry.symbols)))];

/** The statement of a declaration, which has the comment before it. */
const statementOf = (declaration: ts.Declaration) =>
  ts.isVariableDeclaration(declaration)
    ? declaration.parent.parent
    : declaration;

/** The comments that an editor can show for an export, and those inside it. */
const commentsOf = (symbol: ts.Symbol) => {
  const isAlias = (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  const target = isAlias ? checker.getAliasedSymbol(symbol) : symbol;
  return (target.declarations ?? [])
    .map(declaration => statementOf(declaration).getFullText())
    .flatMap(text => text.match(/\/\*\*[\s\S]*?\*\//g) ?? []);
};

/** Whether a comment has a name as code: between backquotes, or as a call. */
const mentions = (comment: string, name: string) =>
  comment.includes("`" + name + "`")
  || new RegExp(`(?<![\\w.])${name}\\(`).test(comment);

for (const { folder, symbols } of entries) {
  await test(`the comments of ${folder} name only what it exports`, () => {
    const own = namesOf(symbols);
    const lacking = known.filter(name => !own.includes(name));
    assert.ok(lacking.includes(folder === "routes" ? "render" : "safeRender"));
    const comments = symbols.map(symbol => ({
      name: symbol.getName(),
      text: commentsOf(symbol).join("\n"),
    }));
    assert.ok(comments.filter(({ text }) => text !== "").length > 50);
    const wrong = comments.flatMap(({ name, text }) =>
      lacking
        .filter(other => mentions(text, other))
        .map(other => `${name} names ${other}`),
    );
    assert.deepEqual(wrong, []);
  });
}

await test("the entry of every library is compared", () => {
  assert.equal(entries.length, peers.length + 1);
});
