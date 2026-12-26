import type { RootFault } from "./invalid-path.ts";
import { pipe } from "../domain/flow.ts";
import { invalidRoot } from "./invalid-path.ts";
import { fromNullishOr } from "../domain/option.ts";
import type { Result } from "../domain/result.ts";
import {
  fail,
  flatMap,
  fromOption,
  map,
  mapError,
  succeed,
} from "../domain/result.ts";
import type { DriveLetter } from "../domain/drive-letter.ts";
import { isDriveLetter } from "../domain/drive-letter.ts";
import type { Start } from "../domain/start.ts";
import { driveStart, relativeStart, shareStart } from "../domain/start.ts";
import { segment } from "../domain/win32-names.ts";
import { expectedNativeEnd } from "./expected-word.ts";
import type { Located, Reader } from "./parse.ts";
import { admitNameWith, capture, parseWith } from "./parse.ts";
import {
  alternateSeparator,
  drivePrefix,
  sharePrefix,
  spelling,
} from "./win32-syntax.ts";

/** The target recognized by this reader. */
type Windows = "win32";

/** The first root fault or an admitted start and its remaining text. */
type Location = Result<Located<Windows>, RootFault>;

/**
 * Matches two initial backslashes, a nonempty server and share separated
 * by backslashes, then a backslash and any remaining text. It captures all
 * three pieces (for example, `\\server\docs\a` gives `server`, `docs`, `a`).
 * Domain checks the two names separately.
 */
const shareThenRest = /^\\\\([^\\]+)\\([^\\]+)\\([^]*)$/u;

/**
 * Matches a leading ASCII letter and colon, so `C:docs` and `c:\docs`
 * reach the drive-root check along with `C:\docs`.
 */
const driveQualified = /* @__PURE__ */ new RegExp(`^${drivePrefix}`, "u");

/**
 * A drive root such as `C:\` occupies three JavaScript string units.
 */
const driveRootLength = 3;

/** Capture position of the server in a share root. */
const serverCapture = 1;

/** Capture position of the share name in a share root. */
const shareCapture = 2;

/** Capture position of the text following a share root. */
const restCapture = 3;

/** Distinguishes a drive, share, unsupported root and relative location. */
export const locate = (text: string): Location => {
  if (driveQualified.test(text)) return locateDrive(text);
  if (text.startsWith(sharePrefix)) return locateShare(text);
  if (
    text.startsWith(spelling.separator)
    || text.startsWith(alternateSeparator)
  )
    return fail(invalidRoot());
  return succeed({ start: relativeStart("win32"), rest: text });
};

/** Only a capital drive followed by its separator is fully qualified. */
const locateDrive = (text: string): Location => {
  const letter = text.charAt(0);
  return isDriveLetter(letter)
    && text.charAt(driveRootLength - 1) === spelling.separator
    ? locatedDrive(letter, text)
    : fail(invalidRoot());
};

/** The canonical drive and the text after its separator. */
const locatedDrive = (letter: DriveLetter, text: string): Location =>
  succeed({ start: driveStart(letter), rest: text.slice(driveRootLength) });

/** A complete share must have a legal server and share name. */
const locateShare = (text: string): Location =>
  pipe(
    shareThenRest.exec(text),
    fromNullishOr,
    fromOption(invalidRoot),
    flatMap(admitMatch),
  );

/** Reads all three required captures without inventing missing values. */
const admitMatch = (found: RegExpExecArray): Location => {
  const withServer = (server: string) =>
    pipe(capture(found, shareCapture, invalidRoot), flatMap(withShare(server)));
  const withShare = (server: string) => (share: string) =>
    pipe(
      capture(found, restCapture, invalidRoot),
      flatMap(withStart(server, share)),
    );
  return pipe(capture(found, serverCapture, invalidRoot), flatMap(withServer));
};

/** Admits the share through Domain and retains the rest for name admission. */
const withStart =
  (server: string, share: string) =>
  (rest: string): Location => {
    const located = (start: Start<Windows, "abs">) => ({ start, rest });
    return pipe(shareStart(server, share), mapError(invalidRoot), map(located));
  };

/**
 * Reads exactly the canonical Windows texts that `win32.render` writes,
 * with backslashes and capital drive letters. Fully qualified drive and
 * share roots and relative paths are supported. The caller states the
 * anchor and endpoint and receives a path of that type on success, or the
 * first root, anchor, endpoint or name failure.
 */
export const parse: Reader<Windows> = /* @__PURE__ */ parseWith<Windows>({
  spelling,
  expectedEnd: expectedNativeEnd,
  readName: /* @__PURE__ */ admitNameWith(segment),
  locate,
});
