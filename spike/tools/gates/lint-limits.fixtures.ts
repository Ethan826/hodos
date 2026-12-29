import type { ExpectedDiagnostics } from "./lint-diagnostics.fixtures.ts";
import type { Row } from "./lint-places.fixtures.ts";
import { both, domain } from "./lint-places.fixtures.ts";

export const declaration = (lines: number) =>
  "export const f = () => {\n"
  + "// padding\n".repeat(lines - 3)
  + "return 1\n}\n";
const fileLines = (lines: number) =>
  "// padding\n".repeat(lines - 1) + "export {}\n";
const width = (columns: number) =>
  "//" + "𝑥".repeat(columns - 2) + "\nexport {}";
// Independent decision conditions avoid indexing and magic numbers.
const decisions = (levels: number) => {
  const names = ["a", "b", "c", "d"].slice(0, levels);
  return (
    "export const f = "
    + `(${names.map(name => name + ": boolean").join(", ")}) => {\n`
    + names.map(name => `if (${name}) {\n`).join("")
    + "return true\n"
    + "}\n".repeat(levels)
    + "return false\n}"
  );
};
const branches = (count: number) => {
  const names = Array.from({ length: count }, (_, index) =>
    JSON.stringify(String.fromCharCode(65 + index)),
  );
  return (
    "type T =\n"
    + names.map(name => "  | " + name).join("\n")
    + "\nexport const f = (t: T) => {\n  switch (t) {\n"
    + names
      .map(name => `    case ${name}: return ${name}.toLowerCase()\n`)
      .join("")
    + "  }\n}"
  );
};
const bindings = (count: number) => {
  const names = Array.from(
    { length: count },
    (_, index) => "x" + String(index),
  );
  return (
    "export const f = (s: string) => {\n"
    + names.map(name => `const ${name} = s.trim()\n`).join("")
    + "return ["
    + names.join(", ")
    + "]\n}"
  );
};
/** Each size limit one past its bound, and at its bound. */
export const limitRows: ReadonlyArray<Row> = [
  {
    name: "file-lines",
    places: domain,
    bad: fileLines(251),
    good: fileLines(250),
  },
  {
    name: "test-file-lines",
    places: ["test"],
    bad: fileLines(351),
    good: fileLines(350),
  },
  { name: "width", places: both, bad: width(81), good: width(80) },
  {
    name: "declaration",
    places: domain,
    bad: declaration(31),
    good: declaration(30),
  },
  { name: "depth", places: domain, bad: decisions(4), good: decisions(3) },
  { name: "branches", places: domain, bad: branches(9), good: branches(8) },
  { name: "bindings", places: domain, bad: bindings(9), good: bindings(8) },
];

/** What each row of `limitRows` must report. */
export const limitDiagnostics: Record<string, ExpectedDiagnostics> = {
  "file-lines": [
    [
      251,
      "max-lines",
      "File has too many lines (251). Maximum allowed is 250.",
      2,
    ],
  ],
  "test-file-lines": [
    [
      351,
      "max-lines",
      "File has too many lines (351). Maximum allowed is 350.",
      2,
    ],
  ],
  width: [
    [1, "limits/line-width", "Line has 81 characters; the limit is 80.", 2],
  ],
  declaration: [
    [
      1,
      "limits/declaration-lines",
      "Top-level declaration 'f' has 31 lines; the budget is 30.",
      2,
    ],
  ],
  depth: [
    [
      1,
      "limits/decision-depth",
      "Top-level declaration 'f' has 4 levels of nested decisions; "
        + "the budget is 3.",
      2,
    ],
  ],
  branches: [
    [
      11,
      "limits/branches",
      "Top-level declaration 'f' has 9 counting branches; the budget is 8.",
      2,
    ],
  ],
  bindings: [
    [
      1,
      "limits/local-bindings",
      "Top-level declaration 'f' has 9 local bindings; the budget is 8.",
      2,
    ],
  ],
};
