import type { Because } from "./attack-types.ts";

const stricter = "the stricter check for untrusted names refuses it";
const checkWindows =
  "check the name with win32.segment before it is used "
  + "on Windows, which refuses it";

/** A text that has a special meaning on Windows only. */
export const onlyWindowsMeaning: Because = {
  why: "it is an ordinary name outside Windows",
  instead: checkWindows,
};

/** A text that a later program can misread. */
export const ordinaryText: Because = {
  why: "it is an ordinary name on every target, and a real file can have it",
  instead: stricter,
};

/** A name which gains special meaning after a separate conversion. */
export const convertedName: Because = {
  why: "it only gains the special meaning after another program changes it",
  instead: "check the name again after converting it",
};

/** A name with a special meaning in the system's own folders. */
export const systemFile: Because = {
  why: "the file system gives it meaning in its own folders",
  instead: "store uploads in a separate folder under generated names",
};

/** A program that reads names as commands, markup or keys. */
export const laterProgram: Because = {
  why: "it is an ordinary name, and only a later program gives it a meaning",
  instead:
    "pass names as arguments and not as text of a command, escape them "
    + "for a page, and never use them as keys of an object",
};

/** An option in front of a command's other arguments. */
export const optionLike: Because = {
  why: "a file can be named so, and only a command line reads it as an option",
  instead: "put -- before the paths of a command; " + stricter,
};

/** Two names that a file system can treat as one. */
export const sameFile: Because = {
  why: "names are compared exactly, and only the file system joins them",
  instead:
    "ask the file system whether the file exists before writing it, "
    + "and open it so that an existing file is an error",
};

/** Letters that only a person confuses. */
export const personOnly: Because = {
  why: "it is a different name, and refusing it would refuse real languages",
  instead: "show who sent the name, and compare names by their exact text",
};

/** A percent sign that an earlier reader has left in a name. */
export const decodedOnce: Because = {
  why: "a name is decoded once, so what is left is ordinary text",
  instead:
    "url.render writes the percent sign as %25; make sure that no "
    + "server behind this one decodes again",
};

/** A character with a meaning in URLs, inside a name. */
export const escapedInUrl: Because = {
  why: "the name keeps the character and it has no meaning there",
  instead: "url.render writes it as an escape, so it stays inside the name",
};

/** A slash that a POSIX path repeats, or a leading dot. */
export const lenientSpelling: Because = {
  why: "the lenient reader promises to accept this spelling",
  instead: "the path has the plain names, and render writes the one spelling",
};

/** A whole path that is legal where the caller asks for it. */
export const askedForIt: Because = {
  why: "the caller asked for an absolute path and this is one",
  instead: "ask for a relative path and append it to a directory of your own",
};

/** An untrusted server. */
export const anyServer: Because = {
  why: "the caller asked for an absolute path, and a share is one",
  instead: "ask for a relative path, or compare the server with your own list",
};

/** A name longer than a file system takes. */
export const tooLong: Because = {
  why: "the limit belongs to a file system and is not the same on each",
  instead: "the file system refuses it; " + stricter,
};
