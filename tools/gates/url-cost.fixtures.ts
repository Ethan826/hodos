import assert from "node:assert/strict"
import { url, segmentsOf, textOf } from "../../src/facade/index.ts"
import { returns } from "../../test/facade/returns.ts"

const [operation, workload, rawSize] = process.argv.slice(2)
const size = Number(rawSize)
assert.ok(Number.isSafeInteger(size) && size > 0)
assert.ok(workload !== undefined)
assert.ok(operation === "render" || operation === "parse"
  || operation === "parseLenient")

const input = (count: number) => {
  switch (workload) {
    case "names": return "a/".repeat(count) + "a"
    case "plain": return "a".repeat(count)
    case "encoded": return "%C3%A9".repeat(count)
    case "needless": return "%41".repeat(count)
    case "percent": return "%".repeat(count)
    case "slashes": return "a" + "/".repeat(count) + "a"
    case "dots": return ".".repeat(count) + "%"
    case "partial": return "%E0%A0".repeat(count)
    case "late": return "%C3%A9".repeat(count) + "%"
    case "plainBad": return "a".repeat(count) + "%"
    default: assert.fail("unknown workload " + workload)
  }
}

const reading = (text: string) => {
  const read = operation === "parse" ? url.parse : url.parseLenient
  const rejected = ["percent", "slashes", "dots", "partial", "late",
    "plainBad"].includes(workload)
  const start = process.cpuUsage()
  const result = returns(() => read("rel", "noTrailingSlash", text))
  const cost = process.cpuUsage(start)
  if (rejected) {
    assert.ok("failure" in result, "refused workload was accepted")
    const failure = workload === "slashes" ? {
      _tag: "InvalidName", position: 1, reason: { _tag: "EmptySegment" },
    } : { _tag: "InvalidEncoding", position: 0 }
    assert.deepEqual(result.failure, failure)
  } else {
    assert.ok("success" in result, "accepted workload was refused")
    const expected = workload === "encoded" ? "é".repeat(size) :
      workload === "needless" ? "A".repeat(size) : text
    if (workload === "names") {
      assert.equal(returns(() => segmentsOf(result.success)).length, size + 1)
    } else {
      const first = returns(() => segmentsOf(result.success))[0]
      assert.ok(first !== undefined)
      assert.equal(returns(() => textOf(first)) === expected, true)
    }
  }
  return cost
}

const rendering = (text: string) => {
  const decoded = workload === "encoded" ? ["é".repeat(size)] :
    text.split("/")
  const directory = returns(() => url.directoryFrom(decoded))
  assert.ok("success" in directory)
  const start = process.cpuUsage()
  const rendered = returns(() => url.render(directory.success))
  const cost = process.cpuUsage(start)
  assert.equal(rendered === text + "/", true)
  return cost
}

const run = () => operation === "render" ?
  rendering(input(size)) : reading(input(size))
const measured = () => {
  const { user, system } = run()
  console.log(JSON.stringify({ cpu: user + system,
    rss: process.resourceUsage().maxRSS }))
}
measured()
