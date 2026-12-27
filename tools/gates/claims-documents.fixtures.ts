import ts from "typescript";

const fencedCode = /^```[\s\S]*?^```$/gm;
const link = /!?\[([^\]]*)\]\([^)]*\)/gu;
const whiteSpace = /\s+/gu;
const headingLine = /^(#+) (.*)$/u;

/** A sentence ends before a space and a capital or a code word. */
const sentenceEnd = /(?<=[.?!:]) (?=[A-Z`"])/u;
const startsItem = /^(?:- |\|)/u;
const isTableRule = (line: string): boolean => /^\|[ |:-]+\|$/u.test(line);

/** One line of text, with the words of a link and without its address. */
export const plainText = (text: string): string =>
  text.replace(link, "$1").replace(whiteSpace, " ").trim();

/**
 * The text below a heading, up to the next heading of its level or above, or
 * `undefined` when the document does not have the heading.
 */
const sectionLines = (
  document: string,
  heading: string,
): ReadonlyArray<string> | undefined => {
  const lines = document.replace(fencedCode, "").split("\n");
  const levelOf = (line: string) => headingLine.exec(line)?.[1]?.length ?? 0;
  const isHeading = (line: string) => headingLine.exec(line)?.[2] === heading;
  const start = lines.findIndex(isHeading);
  if (start < 0) return undefined;
  const level = levelOf(lines[start] ?? "");
  const rest = lines.slice(start + 1);
  const isNext = (line: string) => levelOf(line) > 0 && levelOf(line) <= level;
  const end = rest.findIndex(isNext);
  return end < 0 ? rest : rest.slice(0, end);
};

/** Puts the lines of each paragraph, list item and table row together. */
const blocksOf = (lines: ReadonlyArray<string>): ReadonlyArray<string> => {
  const blocks: Array<string> = [];
  let isOpen = false;
  for (const line of lines) {
    const isText = line.trim() !== "" && !headingLine.test(line);
    if (isText && isOpen && !startsItem.test(line)) {
      blocks.push([blocks.pop() ?? "", line].join(" "));
    } else if (isText) blocks.push(line);
    isOpen = isText;
  }
  return blocks;
};

/** Leaves out the head of each table, which is the row before the rule. */
const withoutTableHeads = (
  blocks: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const isRow = (block: string, index: number) =>
    !isTableRule(block) && !isTableRule(blocks[index + 1] ?? "");
  return blocks.filter(isRow);
};

/**
 * Every sentence of a section, each list item split like a paragraph, and each
 * row of a table as one sentence. `undefined` when the heading is not there.
 */
export const sentencesOf = (
  document: string,
  heading: string,
): ReadonlyArray<string> | undefined => {
  const lines = sectionLines(document, heading);
  const split = (block: string) =>
    block.startsWith("|")
      ? [plainText(block)]
      : plainText(block.replace(/^- /u, "")).split(sentenceEnd);
  return lines === undefined
    ? undefined
    : withoutTableHeads(blocksOf(lines)).flatMap(split);
};

/** The text of an expression with only texts in it, joined by `+`. */
const staticText = (node: ts.Expression): string | undefined => {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (!ts.isBinaryExpression(node)) return undefined;
  const parts = [staticText(node.left), staticText(node.right)];
  const isKnown = (part: string | undefined) => part !== undefined;
  const isSum = node.operatorToken.kind === ts.SyntaxKind.PlusToken;
  return isSum && parts.every(isKnown) ? parts.join("") : undefined;
};

/** Whether a call is `test(...)` or, inside a test, `context.test(...)`. */
const isTestCall = ({ expression }: ts.CallExpression): boolean =>
  (ts.isIdentifier(expression) && expression.text === "test")
  || (ts.isPropertyAccessExpression(expression)
    && expression.name.text === "test");

const ignoring = new Set(["skip", "todo", "only"]);

/** Whether an argument is an object with an option that ignores the test. */
const ignoresTest = (argument: ts.Expression): boolean => {
  const isIgnoring = ({ name }: ts.ObjectLiteralElementLike) =>
    name !== undefined && ts.isIdentifier(name) && ignoring.has(name.text);
  return (
    ts.isObjectLiteralExpression(argument)
    && argument.properties.some(isIgnoring)
  );
};

/**
 * The names of the tests in a file, read from its syntax. A name that the
 * file computes, such as `target + " refuses"`, is not among them.
 */
export const testNames = (code: string): ReadonlySet<string> => {
  const source = ts.createSourceFile("tests.ts", code, ts.ScriptTarget.Latest);
  const names = new Set<string>();
  const nodes: Array<ts.Node> = [source];
  const collect = (node: ts.Node): void => {
    nodes.push(node);
  };
  for (const node of nodes) {
    if (ts.isCallExpression(node) && isTestCall(node)) {
      const [title, ...others] = node.arguments;
      const name = title === undefined ? undefined : staticText(title);
      if (name !== undefined && !others.some(ignoresTest)) names.add(name);
    }
    ts.forEachChild(node, collect);
  }
  return names;
};
