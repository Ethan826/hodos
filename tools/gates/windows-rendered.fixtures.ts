import assert from "node:assert/strict"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { append, win32 } from "../../src/facade/index.ts"

/** A file independently made and the two rendered texts that must open it. */
export interface Reading {
  readonly id: string
  readonly text: string
  readonly content: string
}

const fileName = "value.txt"
const locations = ["first", "second"]

/** Two different contents expose a render that points at the other file. */
export const makeReadings = (root: string): ReadonlyArray<Reading> => {
  const share = win32.share("localhost", "C$")
  assert.ok("success" in share)
  const file = win32.segment(fileName)
  assert.ok("success" in file)
  const make = (location: string) => {
    const directory = root + "\\" + location
    mkdirSync(directory)
    writeFileSync(directory + "\\" + fileName, location)
    const names = win32.directoryFrom(directory.slice(3).split("\\"))
    assert.ok("success" in names)
    const relative = append(names.success, win32.file(file.success))
    return [
      { id: location + "-drive", content: location,
        text: win32.render(append(win32.drive("C"), relative)) },
      { id: location + "-share", content: location,
        text: win32.render(append(share.success, relative)) },
    ]
  }
  return locations.flatMap(make)
}

/** Node must open each rendered drive and share path. */
export const verifyNodeReadings = (readings: ReadonlyArray<Reading>) => {
  for (const reading of readings) {
    assert.equal(readFileSync(reading.text, "utf8"),
      reading.content, reading.id)
  }
}
