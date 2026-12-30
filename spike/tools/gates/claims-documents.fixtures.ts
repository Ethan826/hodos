import ts from "typescript";

const fencedCode = /^```[\s\S]*?^```$/gm;
const picture = /^<picture>[\s\S]*?^<\/picture>$/gm;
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
 * `undefined` when the document does not have the heading. The title is above
 * every other heading, so its text is only the opening: it ends at the first
 * heading of any level.
 */
const sectionLines = (
  document: string,
  heading: string,
): ReadonlyArray<string> | undefined => {
  const text = document.replace(fencedCode, "").replace(picture, "");
  const lines = text.split("\n");
  const levelOf = (line: string) => headingLine.exec(line)?.[1]?.length ?? 0;
  const isHeading = (line: string) => headingLine.exec(line)?.[2] === heading;
  const start = lines.findIndex(isHeading);
  if (start < 0) return undefined;
  const level = levelOf(lines[start] ?? "");
  const rest = lines.slice(start + 1);
  const isTitle = level === 1;
  const isNext = (line: string) =>
    levelOf(line) > 0 && (isTitle || levelOf(line) <= level);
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
  const pending = [node];
  const parts: Array<string> = [];
  for (
    let current = pending.pop();
    current !== undefined;
    current = pending.pop()
  ) {
    if (ts.isStringLiteralLike(current)) parts.push(current.text);
    else if (isConcatenation(current)) {
      pending.push(current.right, current.left);
    } else return undefined;
  }
  return parts.join("");
};

const isConcatenation = (node: ts.Expression): node is ts.BinaryExpression =>
  ts.isBinaryExpression(node)
  && node.operatorToken.kind === ts.SyntaxKind.PlusToken;

/** Whether a call is `test(...)` or, inside a test, `context.test(...)`. */
const isTestCall = ({ expression }: ts.CallExpression): boolean =>
  (ts.isIdentifier(expression) && expression.text === "test")
  || (ts.isPropertyAccessExpression(expression)
    && expression.name.text === "test");

/**
 * Whether an argument can be the function of a test. The `test` of a regular
 * expression takes a text and no function, and a test without one checks
 * nothing.
 */
const isTestBody = (argument: ts.Expression | undefined): boolean =>
  argument !== undefined
  && (ts.isArrowFunction(argument)
    || ts.isFunctionExpression(argument)
    || ts.isIdentifier(argument));

/**
 * The options of a test that proves nothing in the check. `skip` and `todo`
 * ignore its failure. `only` is for work on one test, and does not belong in
 * the repository.
 */
const refusedOptions = new Set(["skip", "todo", "only"]);

/** Reads an option key written as a name or a constant string expression. */
const optionKey = (name: ts.PropertyName): string | undefined => {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  return ts.isComputedPropertyName(name)
    ? staticText(name.expression)
    : undefined;
};

/** Whether an argument is an object with one of the refused options. */
const hasRefusedOption = (argument: ts.Expression): boolean => {
  const isRefused = (property: ts.ObjectLiteralElementLike): boolean => {
    if (property.name === undefined) return false;
    const key = optionKey(property.name);
    if (key === undefined || !refusedOptions.has(key)) return false;
    return (
      !ts.isPropertyAssignment(property)
      || property.initializer.kind !== ts.SyntaxKind.FalseKeyword
    );
  };
  return (
    ts.isObjectLiteralExpression(argument)
    && argument.properties.some(isRefused)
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
      const proves =
        isTestBody(others.at(-1)) && !others.some(hasRefusedOption);
      if (name !== undefined && proves) names.add(name);
    }
    ts.forEachChild(node, collect);
  }
  return names;
};
