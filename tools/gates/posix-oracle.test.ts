import assert from "node:assert/strict"
import path from "node:path"
import { test } from "node:test"
import type { Anchor, Endpoint } from "../../src/facade/index.ts"
import { posix } from "../../src/facade/index.ts"

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"]
const endpoints: ReadonlyArray<Endpoint<"posix">> = ["file", "dir"]
const alphabet = ["a", ".", "/"]

/** Node's spelling of a text, with a directory ended as Hodos ends it. */
const nodeSpelling = (endpoint: Endpoint<"posix">, text: string) => {
  const normal = path.posix.normalize(text)
  return endpoint === "dir" && !normal.endsWith("/") ? normal + "/" : normal
}

await test("what parseLenient accepts, Node normalizes to the same text",
  () => {
    let level = [""]
    let accepted = 0
    for (let size = 1; size <= 8; size += 1) {
      const extend = (start: string) => {
        const add = (character: string) => start + character
        return alphabet.map(add)
      }
      level = level.flatMap(extend)
      for (const text of level) {
        for (const anchor of anchors) {
          for (const endpoint of endpoints) {
            const reading = posix.parseLenient(anchor, endpoint, text)
            if ("success" in reading) {
              accepted += 1
              assert.equal(posix.render(reading.success),
                nodeSpelling(endpoint, text), JSON.stringify(text))
            }
          }
        }
      }
    }
    assert.ok(accepted > 1000)
  })
