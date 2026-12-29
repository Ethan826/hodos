import {
  accepted,
  badServer,
  badShare,
  dot,
  forbidden,
  reserved,
  trailing,
} from "./attack-answers.ts";
import { anyServer } from "./attack-reasons.ts";
import type { Group, ShareAttack } from "./attack-types.ts";

/** A share of an ordinary server. */
const shareOf = (
  attack: string,
  share: string,
  answer: ShareAttack["answer"],
): ShareAttack => ({ attack, server: "server", share, answer });

/** An ordinary share of the server that an attacker names. */
const serverOf = (
  attack: string,
  server: string,
  answer: ShareAttack["answer"],
): ShareAttack => ({ attack, server, share: "docs", answer });

const channel = badShare(reserved);
const legal = accepted(anyServer);

/** Windows servers and shares, tried by `win32.share` and in a path. */
export const shareAttacks: ReadonlyArray<Group<ShareAttack>> = [
  {
    family: "message channels as shares",
    attacks: [
      shareOf("named pipes", "pipe", channel),
      shareOf("named pipes in capitals", "PIPE", channel),
      shareOf("mailslots", "MailSlot", channel),
      shareOf("the channel share", "IPC$", channel),
      shareOf("the channel share in small letters", "ipc$", channel),
      shareOf("the channel share in mixed letters", "iPc$", channel),
      shareOf("the channel share and a dot", "IPC$.", badShare(trailing(4))),
      shareOf("the channel share and a space", "IPC$ ", badShare(trailing(4))),
      shareOf("a name that only begins so", "IPC$x", legal),
      shareOf("the name without its sign", "IPC", legal),
    ],
  },
  {
    family: "Windows device roots",
    attacks: [
      {
        attack: "this computer's pipes",
        server: ".",
        share: "pipe",
        answer: badServer,
      },
      {
        attack: "a path without checks",
        server: "?",
        share: "C:",
        answer: badServer,
      },
      {
        attack: "a share without checks",
        server: "?",
        share: "UNC",
        answer: badServer,
      },
      serverOf("a redirector", ";LanmanRedirector", badServer),
      serverOf("a sign alone", "$", badServer),
      serverOf("a second sign after WSL's name", "wsl$$", badServer),
      serverOf("a letter before WSL's name", "xwsl$", badServer),
      serverOf("a long s in WSL's name", "wſl$", badServer),
    ],
  },
  {
    family: "a share that leaks a login",
    attacks: [
      serverOf("a web server's port", "evil@80", badServer),
      serverOf("a secure web server's port", "evil@SSL@443", badServer),
      serverOf("a hexadecimal address and port", "0xac1d26a@080", badServer),
      serverOf("a raw IPv6 address", "fe80::1", badServer),
      serverOf("an untrusted server", "evil.example", legal),
      serverOf("an address", "192.0.2.1", legal),
      serverOf("a hexadecimal address", "0xac1d26a", legal),
      serverOf("an IPv6 address as a name", "fe80--1.ipv6-literal.net", legal),
    ],
  },
  {
    family: "administrative shares",
    attacks: [
      shareOf("a whole drive", "C$", legal),
      shareOf("the Windows folder", "ADMIN$", legal),
      shareOf("the printer drivers", "print$", legal),
      serverOf("the files of a Linux distribution", "wsl$", legal),
      {
        attack: "this computer's drive",
        server: "127.0.0.1",
        share: "C$",
        answer: legal,
      },
    ],
  },
  {
    family: "climbing out",
    attacks: [
      shareOf("the server above", "..", badShare(dot(".."))),
      serverOf("dots as a server", "..", badServer),
    ],
  },
  {
    family: "devices",
    attacks: [shareOf("NUL as a share", "NUL", badShare(reserved))],
  },
  {
    family: "streams",
    attacks: [shareOf("a stream of a share", "docs:b", badShare(forbidden(4)))],
  },
];
