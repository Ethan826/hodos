import { verifyLock } from "./vendor-lock.ts"

console.log(`Vendor lock verified ${verifyLock(process.cwd())} files.`)
