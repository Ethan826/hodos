import assert from "node:assert/strict"
import { test } from "node:test"
import { posix, segmentsOf } from "../../src/facade/index.ts"
import { names, sameTexts, textsOf } from "./fixtures.ts"

await test("a path of 200,000 names is written and read back", () => {
  const check = () => {
    const texts = Array<string>(200_000).fill("a").concat("b")
    const text = posix.render(posix.directory(names(posix, texts)))
    assert.equal(text.length, 2 * texts.length)
    const reading = posix.parse("rel", "dir", text)
    assert.ok("success" in reading, "the long text is accepted")
    assert.equal(segmentsOf(reading.success).length, texts.length)
    assert.equal(sameTexts(textsOf(reading.success), texts), true)
    const spread = posix.parseLenient("rel", "dir", text.replaceAll("/", "///"))
    assert.ok("success" in spread, "the long spelling is accepted")
    assert.equal(posix.render(spread.success) === text, true)
  }
  assert.doesNotThrow(check)
})
