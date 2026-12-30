import type {
  Anchor,
  Endpoint,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidUploadSegment,
  Target,
} from "../../src/facade/index.ts";
import type { FamilyName } from "./attack-families.ts";

/** The number of a published security advisory. */
export type Advisory = `CVE-${number}-${number}` | `GHSA-${string}`;

/** An attack text can come from published advisories. */
interface Published {
  readonly advisories?: ReadonlyArray<Advisory>;
}

/** Why the library accepts a text, and what protects the caller instead. */
export interface Because {
  readonly why: string;
  readonly instead: string;
}

/** The exact failure. */
export interface Refused<Fault> {
  readonly refused: Fault;
}

/** An accepted text is no defense, so it always carries its reason. */
export interface Accepted {
  readonly accepted: Because;
}

/** What a target's name functions must answer. */
export type NameAnswer<T extends Target> =
  Refused<InvalidSegment<T>> | Accepted;

/** What the upload name functions must answer on every target. */
export type UploadAnswer = Refused<InvalidUploadSegment> | Accepted;

/** An accepted path also states its names and the text it is written as. */
export type PathAnswer<T extends Target> =
  | Refused<InvalidPath<T>>
  | (Accepted & {
      readonly names: ReadonlyArray<string>;
      readonly written: string;
    });

/** One name, tried as a name of each target. */
export interface NameAttack extends Published {
  readonly attack: string;
  readonly text: string;
  readonly posix: NameAnswer<"posix">;
  readonly win32: NameAnswer<"win32">;
  readonly url: NameAnswer<"url">;
  readonly upload: UploadAnswer;
}

/** The text of one path, with the start and the end that a caller asks for. */
export interface PathAttack<T extends Target> extends Published {
  readonly attack: string;
  readonly anchor: Anchor;
  readonly endpoint: Endpoint<T>;
  readonly text: string;
  readonly strict: PathAnswer<T>;
  readonly lenient: PathAnswer<T>;
}

/** One Windows server and share, tried as two names and inside a path. */
export interface ShareAttack {
  readonly attack: string;
  readonly server: string;
  readonly share: string;
  readonly answer: Refused<InvalidShare> | Accepted;
}

/** The attacks of one family on one kind of text. */
export interface Group<Attack> {
  readonly family: FamilyName;
  readonly attacks: ReadonlyArray<Attack>;
}

/** Every known attack, by the kind of text that carries it. */
export interface AttackTable {
  readonly names: ReadonlyArray<Group<NameAttack>>;
  readonly posix: ReadonlyArray<Group<PathAttack<"posix">>>;
  readonly win32: ReadonlyArray<Group<PathAttack<"win32">>>;
  readonly url: ReadonlyArray<Group<PathAttack<"url">>>;
  readonly shares: ReadonlyArray<Group<ShareAttack>>;
}
