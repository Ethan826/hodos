import assert from "node:assert/strict";
import { test } from "node:test";
import { rootOf } from "../../src/domain/win32.ts";
import { textOf } from "../../src/domain/segment.ts";
import { shortTexts, win32 } from "./fixtures.ts";
import {
  devices,
  forbidden,
  nameFault,
  shareFault,
} from "./win32-name-oracle.ts";

const checkName = (text: string) => {
  const fault = nameFault(text);
  const actual = win32.segment(text);
  const label = JSON.stringify(text);
  if (fault !== undefined) {
    assert.deepEqual(actual, { _tag: "Failure", failure: fault }, label);
  } else {
    assert.ok("success" in actual, label);
    assert.equal(textOf(actual.success), text, label);
  }
};

await test("Windows segment agrees with independent UTF-16 admission", () => {
  const alphabet = ["a", ".", " ", "\0", "/", "\\", "\ud800", "\udc00"];
  for (const text of shortTexts(alphabet, 4)) checkName(text);
  for (const character of forbidden) {
    checkName(character);
    checkName("😀" + character + "?");
  }
  for (let unit = 0; unit <= 0xffff; unit += 1) {
    const character = String.fromCharCode(unit);
    for (const text of [character, "a" + character, character + "a"]) {
      checkName(text);
    }
  }
  for (const text of [
    "😀\ud800",
    "?\ud800",
    "a. . ",
    "😀. . ",
    "a. b",
    "é",
    "e\u0301",
    "COM10",
    "COM0",
    "CONIFER",
    "COM⁴",
    "LPT0",
    "CONIN",
    "CONOUT",
    "COM1x",
    "COM1 .",
    "NUL?",
    "COM",
    "NULL",
    "a.NUL",
    "CON-1",
    ".a",
    "a b.c",
    "%2F",
    "#",
    "~",
    " a",
  ])
    checkName(text);
});

/** Enumerates every combination of capital and small letters. */
const caseSpellings = (word: string) => {
  let spellings = [""];
  for (const character of word) {
    const variants = [character.toUpperCase(), character.toLowerCase()];
    const extend = (prefix: string) => {
      const append = (letter: string) => prefix + letter;
      return variants.map(append);
    };
    spellings = spellings.flatMap(extend);
  }
  return spellings;
};

await test("every device spelling is refused in every mixture of case", () => {
  for (const device of devices) {
    for (const spelling of caseSpellings(device)) {
      for (const suffix of [
        "",
        ".txt",
        " .txt",
        "   .tar.gz",
        ".tar.gz",
        "  ..a",
      ]) {
        assert.deepEqual(
          win32.segment(spelling + suffix),
          {
            _tag: "Failure",
            failure: { _tag: "ReservedName" },
          },
          spelling + suffix,
        );
      }
      checkName(spelling + "x");
      checkName("x" + spelling);
    }
  }
});

await test("share agrees with an independent server and name grammar", () => {
  const serverUnits = ["a", "Z", "9", ".", "-", "_", "?", "é", " "];
  const servers = shortTexts(serverUnits, 3);
  const shares = [
    "docs",
    "PIPE",
    "pipes",
    "mailſlot",
    "mailslot1",
    "",
    ".",
    "..",
    "😀?",
    "NUL",
    "foo. ",
    "é",
    "e\u0301",
    "pipe.txt",
    "mailslot .txt",
    "ipc$",
    "IPC",
    "IPC$1",
    "IPC$.txt",
  ];
  for (const server of servers) {
    for (const name of shares) {
      const failure = shareFault(server, name);
      const actual = win32.share(server, name);
      const label = JSON.stringify([server, name]);
      if (failure !== undefined) {
        assert.deepEqual(actual, { _tag: "Failure", failure }, label);
      } else {
        assert.ok("success" in actual, label);
        assert.deepEqual(
          rootOf(actual.success),
          { kind: "share", server, share: name },
          label,
        );
      }
    }
  }
});

/** Checks one server against the independent grammar. */
const checkServer = (server: string) => {
  const failure = shareFault(server, "docs");
  const actual = win32.share(server, "docs");
  const label = JSON.stringify(server);
  if (failure !== undefined) {
    assert.deepEqual(actual, { _tag: "Failure", failure }, label);
  } else {
    assert.ok("success" in actual, label);
    const expected = { kind: "share", server, share: "docs" };
    assert.deepEqual(rootOf(actual.success), expected, label);
  }
};

await test("wsl$ is the only server with a dollar sign", () => {
  const spellings = caseSpellings("wsl$");
  assert.equal(new Set(spellings).size, 8);
  for (const server of spellings) {
    checkServer(server);
    assert.ok("success" in win32.share(server, "docs"), server);
  }
  for (const server of shortTexts(["$", "w", "S", "l", "."], 5)) {
    checkServer(server);
  }
});

await test("no other character can stand in the name wsl$", () => {
  for (let unit = 0; unit <= 0xffff; unit += 1) {
    const character = String.fromCharCode(unit);
    for (const position of [0, 1, 2, 3, 4]) {
      const before = "wsl$".slice(0, position);
      checkServer(before + character + "wsl$".slice(position + 1));
      checkServer(before + character + "wsl$".slice(position));
    }
  }
});

await test("all ASCII case mixtures of channel names are reserved", () => {
  for (const channel of ["pipe", "mailslot", "ipc$"]) {
    for (const spelling of caseSpellings(channel)) {
      assert.deepEqual(win32.share("Server", spelling), {
        _tag: "Failure",
        failure: { _tag: "InvalidShareName", reason: { _tag: "ReservedName" } },
      });
      const extended = win32.share("Server", spelling + "1");
      assert.ok("success" in extended);
      assert.deepEqual(rootOf(extended.success), {
        kind: "share",
        server: "Server",
        share: spelling + "1",
      });
    }
  }
});

await test("directoryFrom refuses holes before a fault in a name", () => {
  const texts = new Array<string>(6);
  texts[1] = "a";
  texts[3] = "😀. ";
  texts[5] = "NUL.txt";
  assert.deepEqual(win32.directoryFrom(texts), {
    _tag: "Failure",
    failure: { _tag: "NotAList" },
  });
  assert.equal(0 in texts, false);
  assert.equal(2 in texts, false);
  assert.equal(4 in texts, false);
  assert.equal(Object.isFrozen(texts), false);
  assert.equal(texts[3], "😀. ");
  assert.equal(texts[5], "NUL.txt");
});
