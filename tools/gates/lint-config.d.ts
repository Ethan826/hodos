import type { Linter } from "eslint"

export function buildLintConfig(projectRoot: string, vendorRoot?: string): Promise<Linter.Config[]>
export function adaptConfig(config: Linter.Config[], limits: Linter.Config[]): Linter.Config[]
