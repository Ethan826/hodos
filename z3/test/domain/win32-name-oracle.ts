import assert from "node:assert/strict";
import type { InvalidSegment } from "../../src/domain/invalid-segment.ts";
import type { InvalidShare } from "../../src/domain/start.ts";

/** The device vocabulary from ruling 5, independent of the implementation. */
export const devices = [
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "CONIN$",
  "CONOUT$",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "COM¹",
  "COM²",
  "COM³",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9",
  "LPT¹",
  "LPT²",
  "LPT³",
];

/** Characters named by the Windows admission contract. */
export const forbidden = '<>:"/\\|?*';

/** ASCII-only upper case, without Unicode case equivalences. */
const asciiUpper = (text: string) => {
  let upper = "";
  for (const character of text) {
    const unit = character.charCodeAt(0);
    upper +=
      unit >= 97 && unit <= 122 ? String.fromCharCode(unit - 32) : character;
  }
  return upper;
};

/** Looks for a fault in the order of ruling 11, using UTF-16 offsets. */
export const nameFault = (
  text: string,
): InvalidSegment<"win32"> | undefined => {
  if (text === "") return { _tag: "EmptySegment" };
  if (text === "." || text === "..") return { _tag: "DotSegment", text };
  let index = 0;
  for (const character of text) {
    const point = character.codePointAt(0);
    assert.ok(point !== undefined);
    if (point >= 0xd800 && point <= 0xdfff) {
      return { _tag: "UnpairedSurrogate", index };
    }
    index += character.length;
  }
  for (let index = 0; index < text.length; index += 1) {
    if (forbidden.includes(text.charAt(index)) || text.charCodeAt(index) < 32) {
      return { _tag: "ForbiddenCharacter", index };
    }
  }
  let end = text.length;
  while (end > 0 && [".", " "].includes(text.charAt(end - 1))) end -= 1;
  if (end < text.length) return { _tag: "TrailingDotOrSpace", index: end };
  const dot = text.indexOf(".");
  let stem = dot < 0 ? text : text.slice(0, dot);
  while (stem.endsWith(" ")) stem = stem.slice(0, -1);
  if (devices.includes(asciiUpper(stem))) return { _tag: "ReservedName" };
  return undefined;
};

/**
 * Whether a server is the one that Windows gives to the files of a Linux
 * distribution, or has only server characters. The initial alphabet is
 * narrower.
 */
const validServer = (server: string) => {
  if (asciiUpper(server) === "WSL$") return true;
  const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const initial = letters + "0123456789";
  if (server.length === 0 || !initial.includes(server.charAt(0))) return false;
  const rest = initial + ".-_";
  for (const character of server) {
    if (!rest.includes(character)) return false;
  }
  return true;
};

/** Checks server before share, and the whole ASCII channel names last. */
export const shareFault = (
  server: string,
  share: string,
): InvalidShare | undefined => {
  if (!validServer(server)) return { _tag: "InvalidServer" };
  const reason = nameFault(share);
  if (reason !== undefined) return { _tag: "InvalidShareName", reason };
  if (["PIPE", "MAILSLOT", "IPC$"].includes(asciiUpper(share))) {
    return { _tag: "InvalidShareName", reason: { _tag: "ReservedName" } };
  }
  return undefined;
};
