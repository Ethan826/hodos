import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, posix, win32 } from "node:path";
import type { TestContext } from "node:test";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import {
  matchesCodexTarget,
  parseManifest,
  verifySkills,
} from "./skills-lock.ts";

const manifest = readFileSync(
  join(repository, ".claude/skills/VENDORED.json"),
  "utf8",
);

const skillsProject = (context: TestContext) => {
  const root = realpathSync.native(
    mkdtempSync(join(tmpdir(), "hodos-skills-")),
  );
  context.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  cpSync(join(repository, ".claude/skills"), join(root, ".claude/skills"), {
    recursive: true,
  });
  mkdirSync(join(root, ".agents"));
  symlinkSync("../.claude/skills", join(root, ".agents/skills"));
  return root;
};

const nested = ".claude/skills/exact-and-total/references";
const plants: Record<string, [RegExp, (root: string) => void]> = {
  "an altered file": [
    /digest mismatch/,
    root => {
      writeFileSync(join(root, nested, "sources.md"), "changed");
    },
  ],
  "a missing file": [
    /missing skill files/,
    root => {
      unlinkSync(join(root, nested, "sources.md"));
    },
  ],
  "an extra nested file": [
    /extra skill file/,
    root => {
      writeFileSync(join(root, nested, "extra.md"), "");
    },
  ],
  "an extra skill": [
    /extra skill file/,
    root => {
      mkdirSync(join(root, ".claude/skills/other"));
      writeFileSync(join(root, ".claude/skills/other/SKILL.md"), "");
    },
  ],
  "a linked file": [
    /nonregular skill entry/,
    root => {
      renameSync(join(root, nested, "sources.md"), join(root, "sources.md"));
      symlinkSync(join(root, "sources.md"), join(root, nested, "sources.md"));
    },
  ],
  "a linked directory": [
    /nonregular skill entry/,
    root => {
      renameSync(join(root, nested), join(root, "references"));
      symlinkSync(join(root, "references"), join(root, nested));
    },
  ],
  "a linked skills directory": [
    /nonregular skills directory/,
    root => {
      renameSync(join(root, ".claude/skills"), join(root, "skills"));
      symlinkSync(join(root, "skills"), join(root, ".claude/skills"));
    },
  ],
  "a Codex link to another place": [
    /Codex skills link/,
    root => {
      unlinkSync(join(root, ".agents/skills"));
      symlinkSync("../elsewhere", join(root, ".agents/skills"));
    },
  ],
  "a Codex link with the same final name": [
    /Codex skills link/,
    root => {
      unlinkSync(join(root, ".agents/skills"));
      symlinkSync("../elsewhere/skills", join(root, ".agents/skills"));
    },
  ],
  "a regular file in place of the Codex link": [
    /Codex skills link.*[\\/]\.agents[\\/]skills$/u,
    root => {
      unlinkSync(join(root, ".agents/skills"));
      writeFileSync(join(root, ".agents/skills"), "../.claude/skills");
    },
  ],
  "a copy in place of the Codex link": [
    /Codex skills link/,
    root => {
      unlinkSync(join(root, ".agents/skills"));
      mkdirSync(join(root, ".agents/skills"));
    },
  ],
};

await test("Codex link target spelling follows the system separator", () => {
  assert.equal(matchesCodexTarget("../.claude/skills", posix.sep), true);
  assert.equal(matchesCodexTarget("..\\.claude\\skills", win32.sep), true);
  assert.equal(matchesCodexTarget("../.claude/skills", win32.sep), true);
  assert.equal(matchesCodexTarget("..\\.claude\\skills", posix.sep), false);
});

await test("Codex link refuses another Windows directory", () => {
  assert.equal(matchesCodexTarget("..\\elsewhere\\skills", win32.sep), false);
});

await test("the vendored skills match their manifest", context => {
  assert.equal(verifySkills(skillsProject(context)), 14);
  assert.equal(verifySkills(repository), 14);
});

for (const [name, [message, plant]] of Object.entries(plants)) {
  await test(`skills lock rejects ${name}`, context => {
    const root = skillsProject(context);
    plant(root);
    assert.throws(() => verifySkills(root), message);
  });
}

await test("skills manifest structure is strict", () => {
  assert.equal(parseManifest(manifest).size, 14);
  const swaps: Array<[string | RegExp, string]> = [
    ["{", ""],
    ['"tag"', '"label"'],
    ['"tag"', '"tag": "v0", "tag"'],
    [/"commit": "[a-f0-9]+"/u, '"commit": "b04148e"'],
    [/"LICENSE": "[a-f0-9]+"/u, '"LICENSE": "bad"'],
    ['"LICENSE"', '"../LICENSE"'],
    ['"LICENSE"', '"test-first/../LICENSE"'],
    ['"test-first/SKILL.md"', '"test-first/OTHER.md"'],
    [/"files": \{[^}]*\}/u, '"files": {}'],
  ];
  for (const [from, to] of swaps) {
    const malformed = manifest.replace(from, to);
    assert.notEqual(malformed, manifest);
    assert.throws(() => parseManifest(malformed));
  }
});
