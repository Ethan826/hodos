import { runGateCommand } from "./gate-command.ts";
import { verifySkills } from "./skills-lock.ts";
import { verifyLock } from "./vendor-lock.ts";

await runGateCommand(() => {
  console.log(`Vendor lock verified ${verifyLock(process.cwd())} files.`);
  console.log(`Skills lock verified ${verifySkills(process.cwd())} files.`);
});
