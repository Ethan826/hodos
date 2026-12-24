import { buildLintConfig } from "./tools/gates/lint-config.js";

export default await buildLintConfig(import.meta.dirname);
