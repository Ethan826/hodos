import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import ts from "typescript"
import { compileText, projectConfig } from "./compiler-fixture.ts"
import { facade, repository } from "./lint-fixtures.ts"

await test("the facade exports exactly the approved values and types", () => {
  const filename = join(repository, facade)
  const { options } = projectConfig("tsconfig.json")
  const program = ts.createProgram([filename], options)
  const source = program.getSourceFile(filename)
  assert.ok(source !== undefined)
  const checker = program.getTypeChecker()
  const module = checker.getSymbolAtLocation(source)
  assert.ok(module !== undefined)
  const exported = checker.getExportsOfModule(module)
  const name = (symbol: ts.Symbol) => symbol.getName()
  assert.deepEqual(exported.map(name).sort(), [
    "Anchor", "AnyPath", "Constructors", "DirectoryEndpoint", "DotName",
    "Endpoint", "FileEndpoint", "InvalidPath", "InvalidSegment", "InvalidText",
    "Path", "Result", "Segment", "Target", "anchorOf", "append", "endpointOf",
    "equals", "posix", "segmentsOf", "targetOf", "textOf", "url",
  ])
})

await test("constructors and inspectors have their exact public signatures",
  () => {
    const lines = [
      'import * as H from "../../src/facade/index.ts"',
      'type Exact<A, B> = 0 extends (1 & A) ? false :',
      '  [A] extends [B] ? [B] extends [A] ? true : false : false',
      'type C<T extends H.Target> = {',
      '  readonly empty: H.Path<T, "rel", H.DirectoryEndpoint<T>>',
      '  readonly root: H.Path<T, "abs", H.DirectoryEndpoint<T>>',
      '  readonly directory: (segments: ReadonlyArray<H.Segment<T>>) =>',
      '    H.Path<T, "rel", H.DirectoryEndpoint<T>>',
      '  readonly file: (name: H.Segment<T>) =>',
      '    H.Path<T, "rel", H.FileEndpoint<T>>',
      '  readonly segment: (text: string) =>',
      '    H.Result<H.Segment<T>, H.InvalidSegment>',
      '  readonly directoryFrom: (texts: ReadonlyArray<string>) =>',
      '    H.Result<H.Path<T, "rel", H.DirectoryEndpoint<T>>, H.InvalidText>',
      '}',
      'type Reader = <A extends H.Anchor, E extends H.Endpoint<"posix">>(',
      '  anchor: A, endpoint: E, text: string) =>',
      '  H.Result<H.Path<"posix", A, E>, H.InvalidPath<"posix">>',
      'const url: Exact<typeof H.url, C<"url">> = true',
      'const posix: Exact<Pick<typeof H.posix, keyof C<"posix">>,',
      '  C<"posix">> = true',
      'const render: Exact<typeof H.posix.render,',
      '  (path: H.AnyPath<"posix">) => string> = true',
      'const parse: Exact<typeof H.posix.parse, Reader> = true',
      'const lenient: Exact<typeof H.posix.parseLenient, Reader> = true',
      'declare const name: H.Segment<"url">',
      'declare const path: H.Path<"posix", "abs", "file">',
      'const text = H.textOf(name)',
      'const target = H.targetOf(path)',
      'const anchor = H.anchorOf(path)',
      'const endpoint = H.endpointOf(path)',
      'const segments = H.segmentsOf(path)',
      'const equal = H.equals(path, H.posix.root)',
      'const first: Exact<typeof text, string> = true',
      'const second: Exact<typeof target, "posix"> = true',
      'const third: Exact<typeof anchor, "abs"> = true',
      'const fourth: Exact<typeof endpoint, "file"> = true',
      'const fifth: Exact<typeof segments, ReadonlyArray<H.Segment<"posix">>>',
      '  = true',
      'const sixth: Exact<typeof equal, boolean> = true',
    ]
    const diagnostics = compileText(lines.join("\n"), "test/facade/virtual.ts")
    assert.deepEqual(diagnostics, [])
  })
