/** Extension refusals and their first UTF-16 index. */
export const extensionCases = [
  { text: "", failure: { code: "EmptyExtension" } },
  { text: "é", failure: { code: "ForbiddenCharacter", index: 0 } },
  { text: "Aé", failure: { code: "ForbiddenCharacter", index: 1 } },
  { text: "\u{1f600}", failure: { code: "ForbiddenCharacter", index: 0 } },
  { text: "Ab\u{1f600}", failure: { code: "ForbiddenCharacter", index: 2 } },
  { text: "\ud800", failure: { code: "ForbiddenCharacter", index: 0 } },
  { text: "Ab\ud800", failure: { code: "ForbiddenCharacter", index: 2 } },
  { text: ".", failure: { code: "ForbiddenCharacter", index: 0 } },
  { text: "Ab.", failure: { code: "ForbiddenCharacter", index: 2 } },
  { text: "_", failure: { code: "ForbiddenCharacter", index: 0 } },
  { text: "Ab_", failure: { code: "ForbiddenCharacter", index: 2 } },
  { text: "txt\n", failure: { code: "ForbiddenCharacter", index: 3 } },
] as const;
