import type {
  Anchor,
  DotName,
  Endpoint,
  InvalidUploadSegment,
  Target,
} from "../../src/facade/index.ts";
import type {
  Accepted,
  Advisory,
  Because,
  NameAnswer,
  NameAttack,
  PathAttack,
  UploadAnswer,
} from "./attack-types.ts";

/** Every target refuses an empty name. */
export const empty = { refused: { code: "EmptySegment" } } as const;

/** The name denotes the current or parent directory. */
export const dot = (text: DotName) =>
  ({ refused: { code: "DotSegment", text } }) as const;

/** The name contains an unpaired UTF-16 surrogate at this index. */
export const half = (index: number) =>
  ({ refused: { code: "UnpairedSurrogate", index } }) as const;

/** The name contains a forbidden character at this index. */
export const forbidden = (index: number) =>
  ({ refused: { code: "ForbiddenCharacter", index } }) as const;

/** A Windows name ends in a dot or space, starting at this index. */
export const trailing = (index: number) =>
  ({ refused: { code: "TrailingDotOrSpace", index } }) as const;

/** A Windows name is reserved. */
export const reserved = { refused: { code: "ReservedName" } } as const;

/** The root of a path is invalid. */
export const badRoot = { refused: { code: "InvalidRoot" } } as const;

/** The name at this position in a URL path has invalid encoding. */
export const badEscape = (position: number) =>
  ({ refused: { code: "InvalidEncoding", position } }) as const;

/** The caller asked for a different anchor. */
export const notAnchor = (expected: Anchor) =>
  ({ refused: { code: "WrongAnchor", expected } }) as const;

/** The caller asked for a different endpoint. */
export const notEnd = <E extends Endpoint<Target>>(expected: E) =>
  ({ refused: { code: "WrongEndpoint", expected } }) as const;

/** The refusal of the name at a position in a path. */
export const at = <Reason>(
  position: number,
  { refused: reason }: { readonly refused: Reason },
) => ({ refused: { code: "InvalidName", position, reason } }) as const;

/** The refusal of a share name, for the reason that its text has. */
export const badShare = <Reason>({
  refused: reason,
}: {
  readonly refused: Reason;
}) => ({ refused: { code: "InvalidShareName", reason } }) as const;

/** The server name is invalid. */
export const badServer = { refused: { code: "InvalidServer" } } as const;

/** An accepted name keeps its text exactly. */
export const accepted = (because: Because): Accepted => ({ accepted: because });

/** An accepted path has these names and is written as this text. */
export const reads = (
  names: ReadonlyArray<string>,
  written: string,
  because: Because,
) => ({ accepted: because, names, written });

/** The same answer from every target. */
export const everywhere = (
  answer: NameAnswer<"posix"> & NameAnswer<"win32"> & NameAnswer<"url">,
) => ({ posix: answer, win32: answer, url: answer });

/** Windows refuses the text and the other two targets accept it. */
export const onlyWindows = (win32: NameAnswer<"win32">, because: Because) => ({
  posix: accepted(because),
  win32,
  url: accepted(because),
});

/** The same answer from both readers. */
export const both = <Answer>(answer: Answer) => ({
  strict: answer,
  lenient: answer,
});

/** A name and its four answers. */
export const named = (
  attack: string,
  text: string,
  answers: Pick<NameAttack, "posix" | "win32" | "url">,
  upload: UploadAnswer,
): NameAttack => ({ attack, text, ...answers, upload });

/** A refusal of an untrusted name. */
export const uploadRefused = (refused: InvalidUploadSegment): UploadAnswer => ({
  refused,
});

/** A path that the caller expects to have this start and this end. */
export const asked =
  <T extends Target>(anchor: Anchor, endpoint: Endpoint<T>) =>
  (
    attack: string,
    text: string,
    answers: Pick<PathAttack<T>, "strict" | "lenient">,
  ): PathAttack<T> => ({ attack, anchor, endpoint, text, ...answers });

/** A row whose text comes from these advisories. */
export const cited = <Attack extends NameAttack | PathAttack<Target>>(
  advisories: ReadonlyArray<Advisory>,
  attack: Attack,
): Attack => ({ ...attack, advisories });
