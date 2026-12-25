import { test } from "node:test";
import * as fc from "fast-check";
import * as hodos from "../../src/facade/index.ts";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";

import {
  agree,
  fromEffect,
  fromFpTs,
  fromMain,
  fromNeverthrow,
  texts,
} from "./adapter-results.ts";

const nameReaders = [
  ["posix", hodos.posix, forEffect.posix, forFpTs.posix, forNeverthrow.posix],
  ["win32", hodos.win32, forEffect.win32, forFpTs.win32, forNeverthrow.win32],
  ["url", hodos.url, forEffect.url, forFpTs.url, forNeverthrow.url],
  [
    "native POSIX",
    hodos.posixPaths,
    forEffect.posixPaths,
    forFpTs.native,
    forNeverthrow.posixPaths,
  ],
  [
    "native Windows",
    hodos.win32Paths,
    forEffect.win32Paths,
    forFpTs.native,
    forNeverthrow.win32Paths,
  ],
] as const;

for (const [target, main, effect, fpTs, neverthrow] of nameReaders) {
  const check = (text: string) => {
    for (const [safe, plain] of [
      ["safeSegment", "segment"],
      ["safeUploadSegment", "uploadSegment"],
      ["safeExtension", "extension"],
    ] as const)
      agree(plain + " " + JSON.stringify(text), fromMain(main[safe](text)), [
        fromEffect(effect[plain](text)),
        fromFpTs(fpTs[plain](text)),
        fromNeverthrow(neverthrow[plain](text)),
      ]);
    const names = ["ok", text];
    agree("directoryFrom " + text, fromMain(main.safeDirectoryFrom(names)), [
      fromEffect(effect.directoryFrom(names)),
      fromFpTs(fpTs.directoryFrom(names)),
      fromNeverthrow(neverthrow.directoryFrom(names)),
    ]);
  };
  await test(`${target} name readers match the main entry`, async () => {
    for (const text of ["", ".", "a/", "Aa9", "NUL", "a.", "a%2Fb", "\uD800"])
      check(text);
    await fc.assert(fc.property(texts, check), { numRuns: 1000 });
  });
}

await test("share readers return the main entry's answers", async () => {
  const check = (server: string, name: string) => {
    agree(
      JSON.stringify([server, name]),
      fromMain(hodos.win32.safeShare(server, name)),
      [
        fromEffect(forEffect.win32.share(server, name)),
        fromFpTs(forFpTs.win32.share(server, name)),
        fromNeverthrow(forNeverthrow.win32.share(server, name)),
      ],
    );
  };
  check("Server_1", "Docs");
  check("server", "Pipe");
  check("server", "a/");
  check("-server", "Docs");
  await fc.assert(fc.property(texts, texts, check));
});
