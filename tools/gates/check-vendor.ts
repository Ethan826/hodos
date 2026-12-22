import { verifySkills } from "./skills-lock.ts"
import { verifyLock } from "./vendor-lock.ts"

console.log(`Vendor lock verified ${verifyLock(process.cwd())} files.`)
console.log(`Skills lock verified ${verifySkills(process.cwd())} files.`)
