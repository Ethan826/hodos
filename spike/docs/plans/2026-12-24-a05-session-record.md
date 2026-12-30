# A05 session record

Task: [A05](2026-12-24-a05-native-paths-task.md), with its [design](2026-12-24-a05-native-paths-design.md). Landed as 708ae2b on
2026-12-24, with the owner's approval of the same day.

| Step | Client | Result |
| --- | --- | --- |
| Task review my1xbehd-uw03ls | Codex | Thirteen findings. The owner decided one, that writing a native path returns a result. The others are settled in the task |
| Implement my1y2rjk-oi3gqx, launch 1 | Codex | Tests only, and then it stopped. The owner approved a back-up, and the tests came back as a logged change |
| Implement my1ykly9-2hj44i, launch 2 | Codex | The whole task |
| Review my1ziovr-mpv7v0, launch 3 | Claude, $0.55 | Three major findings, each a ruling of the coordinator that was not applied yet, and one minor on a false reason in a comment |
| Correction my1zkmmj-esk5to, launch 4 | Codex | Two tests, and comments |
| Review my1zzr0b-2fur4f, launch 5 | Claude, $1.00 | Two minor findings, on comments |
| Correction my202zv1-x2ra39, launch 6 | Codex | The two comments |
| Review my20ba6e-hlwdzh, launch 7 | Claude, $0.47 | No findings |

Seven launches of at most seven, and both corrections. On 2026-12-24 the owner chose to read `src` as the work ships, so the reviews did not
wait for it.

## Results

- `NativePaths`, `posixPaths`, `win32Paths`, `safeRender`, and `extension`, `safeExtension` and `withExtension` on every target.
- The check passed with 1,624 tests on macOS and on the four runners of GitHub, in run 51660240979, and so did both jobs on real Windows.
- Of 39 changes made one at a time on a copy, 38 fail a test. The other one removes the signature of `equals` for native paths, and
  everything that compiled still compiles.

## What went wrong, and why

- Launch 1 was lost. The task asked for each new test to be seen failing, and the brief allowed only `bun run check`, which stops at the
  compiler. The coordinator now checks that the implementer may run a command for every step that a task requires.
- The design first said that mixing both implementations could not give a wrong path. The task review found that the root survives and that
  the text can still be useless to the other system. The coordinator had tested that both write the same text, and not that each can read it.
- Two tests in the task's table could not show their promise. One named the wrong bundle, and one missed a nested `append` as the base. The
  changes made one at a time found both.
- The service was missing from 1.0 until the owner objected to an example. A decision of 2026-12-22 against adapters to Node's functions
  had also dropped it, for a reason that covers only Node's functions.

## Limits

- The reviews could read files and could not run the tests.
- Bundles were tested with Bun only.

## Account of session my1y2heb-2hmrrk

- Session: my1y2heb-2hmrrk, closed
- Base: 4905df0591c2ac99f42c4d4deda9228a94f6c893
- Final tree: c043db481132a1fe1cdde678671a02d96fd3069d
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

### Rows

1. implementer, at 1952 (op my1y2rjk-oi3gqx): 9296d5646171f16f7c06eeb8a736eb84a1a6b1bc to b36cc72381ea9f0d0996e27a9cfbefe8713fc956, 17 paths
2. back-up, at 1954: b36cc72381ea9f0d0996e27a9cfbefe8713fc956 to 9296d5646171f16f7c06eeb8a736eb84a1a6b1bc, 17 paths, requested at 1953, target open, keepCount false
3. logged change, at 1956 (op my1ykfit-8zv0lr): 9296d5646171f16f7c06eeb8a736eb84a1a6b1bc to b36cc72381ea9f0d0996e27a9cfbefe8713fc956, 17 paths
4. implementer, at 1970 (op my1ykly9-2hj44i): b36cc72381ea9f0d0996e27a9cfbefe8713fc956 to b21ef65a2f4113475ae2c0de43eba62d78f14722, 32 paths
5. correction 1, at 2011 (op my1zkmmj-esk5to): b21ef65a2f4113475ae2c0de43eba62d78f14722 to 9f86a7bfa45c5c2d5834f0e236c5a43520ae411f, 8 paths
6. correction 2, at 2049 (op my202zv1-x2ra39): 9f86a7bfa45c5c2d5834f0e236c5a43520ae411f to c043db481132a1fe1cdde678671a02d96fd3069d, 2 paths

### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/my1y2heb-2hmrrk.task.md`, digest f20bf1ffc4ad23d200b1e4952153d4b866108291dffa876e23fdea7d4a83d7cc
- row 1, implementer: prior work present at open: none
- row 2, back-up: note: The owner approved this on 2026-12-24. Launch my1y2rjk-oi3gqx wrote tests only and stopped, because the task asked for tests that were seen to fail and the brief allowed only bun run check. The tests are kept and return as a logged change.
- row 3, logged change: note: The tests that launch 1 wrote, unchanged, put back with the owner's approval of 2026-12-24. No file in src changed.
- row 3, logged change: names no finding
- row 4, implementer: task `/Users/ethan/Desktop/projects/hodos-state/my1y2heb-2hmrrk.task.md`, digest f20bf1ffc4ad23d200b1e4952153d4b866108291dffa876e23fdea7d4a83d7cc
- row 4, implementer: prior work present at open: none
- row 5, correction 1: corrects review my1ziovr-mpv7v0
- row 5, correction 1: findings copy `/Users/ethan/Desktop/projects/hodos-state/my1y2heb-2hmrrk.my1ziovr-mpv7v0.e1efb39f44329f219d92ba2afda03a7310836039b5089b7e95d39b3b2c1130a7.findings.md`
- row 5, correction 1: finding my1ziovr-mpv7v0:F1 (major), path `src/facade/native-paths.ts`: answered by correction 1; not overruled; no settlement recorded
- row 5, correction 1: finding my1ziovr-mpv7v0:F2 (major), path `tools/gates/native-types.test.ts`: answered by correction 1; not overruled; no settlement recorded
- row 5, correction 1: finding my1ziovr-mpv7v0:F3 (major), path `tools/gates/native-bundles.test.ts`: answered by correction 1; not overruled; no settlement recorded
- row 5, correction 1: finding my1ziovr-mpv7v0:F4 (minor), path `src/facade/posix.ts`: answered by correction 1; not overruled; no settlement recorded
- row 5, correction 1: owner's notes:

```
Coordinator: fix all four findings as rulings R10, R11, R12 and the last ruling say. No function changes what it accepts, refuses or gives. Change only comments in src, and tests.

For F2 and F3, show that each new test can fail. Remove the native overload of append, see the test of F2 fail, and restore it. Remove the mark @__PURE__ in front of service( for posixPaths, see the test of the win32Paths bundle fail, restore it, and do the same the other way round. The commands of ruling R8 are allowed.

Your work is complete when the four findings are fixed, bun run check passes with more than 1,621 tests and none skipped, and the handoff is written. The handoff lists each file changed and why, each command with its exit code, and the failures that you showed. Work left to the coordinator goes under the heading For the coordinator, and is no reason to write Work incomplete.
```

- row 6, correction 2: corrects review my1zzr0b-2fur4f
- row 6, correction 2: findings copy `/Users/ethan/Desktop/projects/hodos-state/my1y2heb-2hmrrk.my1zzr0b-2fur4f.ca9a8b3a12ce9cbb938429df0f84d054433ea1d229aa2d87f8b5d0b267598436.findings.md`
- row 6, correction 2: finding my1zzr0b-2fur4f:F1 (minor), path `src/domain/target.ts`: answered by correction 2; not overruled; no settlement recorded
- row 6, correction 2: finding my1zzr0b-2fur4f:F2 (minor), path `src/facade/constructors.ts`: answered by correction 2; not overruled; no settlement recorded
- row 6, correction 2: owner's notes:

```
Coordinator: fix both findings, and change only comments, in src/domain/target.ts and src/facade/constructors.ts. If a comment beside one of them says the same wrong thing, fix it too and name it in the handoff.

F1: the owner asked whether "native" means that Hodos reads something from the system. So the comment on Target explains the four words in turn. "native" is the target of the paths of NativePaths: its names follow the Windows rules, which are valid on both systems, and its root can be that of either. Hodos never asks which system it is on. The comment on NativeTarget says that it means the two concrete systems, "posix" and "win32", and that "native" is not one of them.

F2: say what is accepted (one or more ASCII letters and digits, with the case kept), and give both failures: EmptyExtension, and ForbiddenCharacter with the zero-based index of the first refused character in UTF-16 units. Say the same of extension, which throws.

Your work is complete when both are fixed, bun run check passes with 1,624 tests and none skipped, and the handoff is written. The commands of ruling R8 are allowed. Work left to the coordinator goes under the heading For the coordinator, and is no reason to write Work incomplete.
```


### Paths

#### `src/domain/constructors.ts`

- row 4, implementer: modified 100644 53d98e62642de10782a0c3249f6bc1c68e44c34b to 100644 5fc520e7ebfce867fded971411a148400ab16d80

#### `src/domain/extension.ts`

- row 4, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 06d5baacdff907f7f45a65151c4356c9a99e9a20

#### `src/domain/invalid-segment.ts`

- row 4, implementer: modified 100644 6348e2a00fe1c3dde84daa2f370d4bdaf4b38c93 to 100644 5f3aae2662390a95907ad4b9737843dd2e8743c5

#### `src/domain/native.ts`

- row 4, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 c38c7a39f6f9089b8ad51e5f923c415b63912290

#### `src/domain/path.ts`

- row 4, implementer: modified 100644 986bfd4e5e0da3e7bf5d059272bc0e294af35044 to 100644 50eab76e03a41bcc1c6ac2ccd84c3ac2a1dfdd3d

#### `src/domain/segment.ts`

- row 4, implementer: modified 100644 610726dce3c3d95f1fa1cd07c97753a73a994437 to 100644 d5f0158c77039cbbdbfd1d691d194259ca4c2eb2
- row 5, correction 1: modified 100644 d5f0158c77039cbbdbfd1d691d194259ca4c2eb2 to 100644 71f5ed982dff9d40beae6c2475d9e86277ff7e01

#### `src/domain/start.ts`

- row 4, implementer: modified 100644 ddcc8cb664b3bbfc1293618da655a5bdfce9b4a7 to 100644 8146514be3d878dbb28911266385ea615ea36cdb

#### `src/domain/target.ts`

- row 4, implementer: modified 100644 984cde468f059768ccad55bfc067f9c0de719dea to 100644 c4abceb5fa71225cbc93e39c9728c589bcfc3608
- row 6, correction 2: modified 100644 c4abceb5fa71225cbc93e39c9728c589bcfc3608 to 100644 8ba19a7b052a21d01a736807b44e44ce5a6da710; answers my1zzr0b-2fur4f:F1

#### `src/facade/constructors.ts`

- row 4, implementer: modified 100644 5e94eb4d13aa7177a8c9d8f0d753c68c44eb2600 to 100644 92498d3cb82893317f57e57c848d368ad116b343
- row 5, correction 1: modified 100644 92498d3cb82893317f57e57c848d368ad116b343 to 100644 20c653ff11b78540fc569b48364a8092e136275c
- row 6, correction 2: modified 100644 20c653ff11b78540fc569b48364a8092e136275c to 100644 d5e652fef813a0e8a75b17de4e4f902005720ae0; answers my1zzr0b-2fur4f:F2

#### `src/facade/extensions.ts`

- row 4, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 445d7a40fff6783bca0eaf1dd6fa1744150d0f89

#### `src/facade/index.ts`

- row 4, implementer: modified 100644 324fea9eaca22185ed096f0add83b0871966c2b3 to 100644 30c5e3f9d7f25f111330bcbf95f36059a3ca3b8a

#### `src/facade/native-paths.ts`

- row 4, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 3a1459fd49227291c50815e3b9356f5e8fe20169
- row 5, correction 1: modified 100644 3a1459fd49227291c50815e3b9356f5e8fe20169 to 100644 7fa1efd021e306265afbae9452e1de5af3548d06; answers my1ziovr-mpv7v0:F1

#### `src/facade/posix.ts`

- row 4, implementer: modified 100644 23ba08a6df77d7e4436df846657ffc48bafd216c to 100644 6469536c3e07501c8c21d0452362f301c0e86486
- row 5, correction 1: modified 100644 6469536c3e07501c8c21d0452362f301c0e86486 to 100644 77acd87391cc8ad4b1e9d8f4c834b9bac3837ac0; answers my1ziovr-mpv7v0:F4

#### `src/facade/url.ts`

- row 4, implementer: modified 100644 70583bf9020c0af2caa6a3abaf8771e1684c27ea to 100644 64231de8fdf287f4f46964be0df07c5cb2f99434
- row 5, correction 1: modified 100644 64231de8fdf287f4f46964be0df07c5cb2f99434 to 100644 534adb8f8337bf00c247581aafaf995efad623c2

#### `src/facade/win32.ts`

- row 4, implementer: modified 100644 309e705f0384ce78fafdd3a1d7aeebd72019c79d to 100644 c17a4c1b5c5fdf6d39c3c8bba339843c0be8ee4f
- row 5, correction 1: modified 100644 c17a4c1b5c5fdf6d39c3c8bba339843c0be8ee4f to 100644 70242b56bf1da8975e199adeb63b1f206e6b1ed3

#### `src/features/append.ts`

- row 4, implementer: modified 100644 13ad63c35d7831476a8991e3d65c80a5b37c6684 to 100644 12a0ba87ce3319b14fb73e2bc4850d6e45d916d2

#### `src/format/invalid-path.ts`

- row 4, implementer: modified 100644 16ae5497f80d8b2e4358c849c9275d1e859d515a to 100644 026d131850849895f8113f702bc9906db9c4f54f

#### `src/format/native.ts`

- row 4, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 191ff536f205152197dbacbd9fe7b361d9567e99

#### `src/format/parse.ts`

- row 4, implementer: modified 100644 f2b8c8a8ca67c71381816720a4a530e8edb2cc1b to 100644 72f4c5e1c08d01dab34d0276f4d2960fc351b88f

#### `src/format/posix-lenient.ts`

- row 4, implementer: modified 100644 c3810dabf72b8d0b94f82ff30458348dd55b2471 to 100644 034be1e29cef26a020fde5c60ee2fd9e321519d6

#### `src/format/posix-parse.ts`

- row 4, implementer: modified 100644 1b098b11057f3ad5bcb09f0344a4024a0092c249 to 100644 16dbd5233f6cfd67400cc693da021c57d5d68645

#### `src/format/public-failure.ts`

- row 4, implementer: modified 100644 ad0e2b217a129101fd1c96cae95fb6fe8639b621 to 100644 5232b433f14332dc54616eac73da7d398d6b0d56

#### `src/format/win32-lenient.ts`

- row 4, implementer: modified 100644 a47da7ad68f24024e172844f095684fb376ba412 to 100644 4d587ab63465fe8bdc1f13b62cfd61098c03cde6

#### `src/format/win32-parse.ts`

- row 4, implementer: modified 100644 aef7d89fb17298ee2c0e552194a476ef33d931f4 to 100644 1c7a41c7cbccf1318e1b252787c38cd0b02758c9

#### `test/domain/law-suite.ts`

- row 1, implementer: modified 100644 a4e54a188e18464f103549ed559531e28967a704 to 100644 dde35e86d30f9da280735ae4a21d776c29b26198
- row 2, back-up: modified 100644 dde35e86d30f9da280735ae4a21d776c29b26198 to 100644 a4e54a188e18464f103549ed559531e28967a704
- row 3, logged change: modified 100644 a4e54a188e18464f103549ed559531e28967a704 to 100644 dde35e86d30f9da280735ae4a21d776c29b26198

#### `test/facade/attack-cases.ts`

- row 1, implementer: modified 100644 e0b5612910ef9cd1651337a99a8fc2d7ab6b7a80 to 100644 e6003e8a2c2286b4fe9de2457ec36fda773c22b7
- row 2, back-up: modified 100644 e6003e8a2c2286b4fe9de2457ec36fda773c22b7 to 100644 e0b5612910ef9cd1651337a99a8fc2d7ab6b7a80
- row 3, logged change: modified 100644 e0b5612910ef9cd1651337a99a8fc2d7ab6b7a80 to 100644 e6003e8a2c2286b4fe9de2457ec36fda773c22b7

#### `test/facade/attack-context.test.ts`

- row 1, implementer: modified 100644 4efa727fbe76e6bc4f8b325d7a20ff2cf2425d98 to 100644 0980ab71607465a8c2f87412d3ecf769fc8e535c
- row 2, back-up: modified 100644 0980ab71607465a8c2f87412d3ecf769fc8e535c to 100644 4efa727fbe76e6bc4f8b325d7a20ff2cf2425d98
- row 3, logged change: modified 100644 4efa727fbe76e6bc4f8b325d7a20ff2cf2425d98 to 100644 0980ab71607465a8c2f87412d3ecf769fc8e535c
- row 4, implementer: modified 100644 0980ab71607465a8c2f87412d3ecf769fc8e535c to 100644 f3e3ea4c8afd00ada79c120e813b4e7734919b6d

#### `test/facade/attack-extensions.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 81f4b516ad2a336834cd7e3111a004971281bd41
- row 2, back-up: deleted 100644 81f4b516ad2a336834cd7e3111a004971281bd41 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 81f4b516ad2a336834cd7e3111a004971281bd41

#### `test/facade/attack-families.ts`

- row 1, implementer: modified 100644 834b81fb822cd466f9ae0203cebda2829f12c97d to 100644 306ff837886c206f53d3ae671a5f8df0ec796238
- row 2, back-up: modified 100644 306ff837886c206f53d3ae671a5f8df0ec796238 to 100644 834b81fb822cd466f9ae0203cebda2829f12c97d
- row 3, logged change: modified 100644 834b81fb822cd466f9ae0203cebda2829f12c97d to 100644 306ff837886c206f53d3ae671a5f8df0ec796238

#### `test/facade/attack-native-paths.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8ef561752868c5fad552fd00cd87f553b2799770
- row 2, back-up: deleted 100644 8ef561752868c5fad552fd00cd87f553b2799770 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 8ef561752868c5fad552fd00cd87f553b2799770

#### `test/facade/attack-readers.ts`

- row 1, implementer: modified 100644 08c9b0a7088b67c8b2e5b8540d1d67db32570011 to 100644 317c5a82ec755246a668a3fa0b72a2c7f988a005
- row 2, back-up: modified 100644 317c5a82ec755246a668a3fa0b72a2c7f988a005 to 100644 08c9b0a7088b67c8b2e5b8540d1d67db32570011
- row 3, logged change: modified 100644 08c9b0a7088b67c8b2e5b8540d1d67db32570011 to 100644 317c5a82ec755246a668a3fa0b72a2c7f988a005

#### `test/facade/attack-roles.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 c87df0836590dc2aff66ac5657efa2428fc7f954
- row 2, back-up: deleted 100644 c87df0836590dc2aff66ac5657efa2428fc7f954 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 c87df0836590dc2aff66ac5657efa2428fc7f954
- row 4, implementer: modified 100644 c87df0836590dc2aff66ac5657efa2428fc7f954 to 100644 d3635fbaa94b34f7ac04bd38e9461b19b27cce5f

#### `test/facade/attacks.test.ts`

- row 1, implementer: modified 100644 5397bb12185d8634a3eb37a05e3cc6d09c54defd to 100644 7604c9b394509fdadf803f424aa9cdc4354b34bb
- row 2, back-up: modified 100644 7604c9b394509fdadf803f424aa9cdc4354b34bb to 100644 5397bb12185d8634a3eb37a05e3cc6d09c54defd
- row 3, logged change: modified 100644 5397bb12185d8634a3eb37a05e3cc6d09c54defd to 100644 7604c9b394509fdadf803f424aa9cdc4354b34bb

#### `test/facade/extensions.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 fd6f273ce514fe466805f6868f4033d3394e254f
- row 2, back-up: deleted 100644 fd6f273ce514fe466805f6868f4033d3394e254f to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 fd6f273ce514fe466805f6868f4033d3394e254f
- row 4, implementer: modified 100644 fd6f273ce514fe466805f6868f4033d3394e254f to 100644 df52dfae55ed940033697f01b33e2ed800260a0f

#### `test/facade/native-laws.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 4e72b4315d5aaf62cd17add10d25b09d1917769e
- row 2, back-up: deleted 100644 4e72b4315d5aaf62cd17add10d25b09d1917769e to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 4e72b4315d5aaf62cd17add10d25b09d1917769e
- row 4, implementer: modified 100644 4e72b4315d5aaf62cd17add10d25b09d1917769e to 100644 81ca457cb34b31e59b8b9d249341c06039de9af9

#### `test/facade/native-paths.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 bea6735db09628c0c7ab94250610b44372119f06
- row 2, back-up: deleted 100644 bea6735db09628c0c7ab94250610b44372119f06 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 bea6735db09628c0c7ab94250610b44372119f06
- row 4, implementer: modified 100644 bea6735db09628c0c7ab94250610b44372119f06 to 100644 47a57cb57fabd6bc64e799a18eddd7bd36b7dc55

#### `test/facade/opacity.test.ts`

- row 1, implementer: modified 100644 d39facb5bc40411fffffd7f6eaad2d660ed0302e to 100644 2a833c96edd06e5e8d467d31125708f01ef307c3
- row 2, back-up: modified 100644 2a833c96edd06e5e8d467d31125708f01ef307c3 to 100644 d39facb5bc40411fffffd7f6eaad2d660ed0302e
- row 3, logged change: modified 100644 d39facb5bc40411fffffd7f6eaad2d660ed0302e to 100644 2a833c96edd06e5e8d467d31125708f01ef307c3
- row 4, implementer: modified 100644 2a833c96edd06e5e8d467d31125708f01ef307c3 to 100644 8cca056e0b02e2bf020da40095716089bf6eedf1

#### `tools/gates/facade-types.test.ts`

- row 1, implementer: modified 100644 f753f23ddc47c9df1bdc8f440203f98f190b4771 to 100644 0ea2c167b0b16f4e20d27ba31a79cee4c86a5dea
- row 2, back-up: modified 100644 0ea2c167b0b16f4e20d27ba31a79cee4c86a5dea to 100644 f753f23ddc47c9df1bdc8f440203f98f190b4771
- row 3, logged change: modified 100644 f753f23ddc47c9df1bdc8f440203f98f190b4771 to 100644 0ea2c167b0b16f4e20d27ba31a79cee4c86a5dea

#### `tools/gates/native-bundles.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 30795f4bee9514148e7f960b19bbe41c2d542551
- row 2, back-up: deleted 100644 30795f4bee9514148e7f960b19bbe41c2d542551 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 30795f4bee9514148e7f960b19bbe41c2d542551
- row 5, correction 1: modified 100644 30795f4bee9514148e7f960b19bbe41c2d542551 to 100644 f50634427bf47b9716ad29aa430b4af15181c183; answers my1ziovr-mpv7v0:F3

#### `tools/gates/native-types.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 a5c1b96dff2e8ce58ef01ad72be2d1b89190269c
- row 2, back-up: deleted 100644 a5c1b96dff2e8ce58ef01ad72be2d1b89190269c to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 a5c1b96dff2e8ce58ef01ad72be2d1b89190269c
- row 4, implementer: modified 100644 a5c1b96dff2e8ce58ef01ad72be2d1b89190269c to 100644 c97e794e7da9193d19f7fb60b12f5747edff77c3
- row 5, correction 1: modified 100644 c97e794e7da9193d19f7fb60b12f5747edff77c3 to 100644 34651358dd26530d21fe983a91c835e0ffda4e26; answers my1ziovr-mpv7v0:F2

#### `tools/gates/platform-independence.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 824063c5465b92c1b22315e8e5fd9bf2b9ef6164
- row 2, back-up: deleted 100644 824063c5465b92c1b22315e8e5fd9bf2b9ef6164 to 000000 0000000000000000000000000000000000000000
- row 3, logged change: added 000000 0000000000000000000000000000000000000000 to 100644 824063c5465b92c1b22315e8e5fd9bf2b9ef6164
- row 4, implementer: modified 100644 824063c5465b92c1b22315e8e5fd9bf2b9ef6164 to 100644 81b200bad47d42ce3fbb373f989ca5ebd398e1d8
