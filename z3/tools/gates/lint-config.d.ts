import type { Linter } from "eslint";

/** The globs of the gate tests and their fixtures. */
export const gateTestFiles: ReadonlyArray<string>;
export function buildLintConfig(
  projectRoot: string,
  vendorRoot?: string,
): Promise<Linter.Config[]>;
export function adaptConfig(
  config: Linter.Config[],
  limits: Linter.Config[],
): Linter.Config[];
