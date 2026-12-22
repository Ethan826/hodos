import type { InvalidPath } from "../domain/invalid-path.ts"
import { invalidRoot } from "../domain/invalid-path.ts"
import type { Option } from "../domain/option.ts"
import { firstSomeOf } from "../domain/option.ts"
import type { Result } from "../domain/result.ts"
import { flatMap, fromOption } from "../domain/result.ts"
import type { Located } from "./parse.ts"

/** The outcome for a text that has the shape of one kind of root. */
type Location = Result<Located, InvalidPath<never>>

/** Looks for one kind of root at the start of a text. */
export type RootShape = (text: string) => Option<Location>

/** Finds the root of a text by its shape. A text of no shape is refused. */
export const locateBy =
  (shapes: ReadonlyArray<RootShape>) =>
  (text: string): Location => {
    const locationIn = (shape: RootShape) => shape(text)
    const itself = (location: Location) => location
    const found = firstSomeOf(shapes.map(locationIn))
    return flatMap(itself)(fromOption(invalidRoot)(found))
  }
