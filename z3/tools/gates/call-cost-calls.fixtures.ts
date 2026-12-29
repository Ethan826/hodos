import { append, posix, url, win32 } from "../../src/facade/index.ts";
import {
  plainAppend,
  plainName,
  plainPath,
  plainPosixParse,
  plainRender,
  plainUpload,
  plainUrlParse,
  plainUrlRender,
  plainWindowsParse,
} from "./call-cost-plain.fixtures.ts";
import type { PlainPath } from "./call-cost-plain.fixtures.ts";
import type { UsualRatio } from "./time-ratio.fixtures.ts";

/** A Hodos call and a plain version that does similar work. */
export interface ComparedCall extends UsualRatio {
  readonly hodos: () => unknown;
  readonly plain: () => unknown;
}

const folders = ["srv", "data", "users", "alice"];
const photo = "photo.jpg";
const upload = "holiday photo.jpg";
/** How many names `append` adds, one at a time, to a growing path. */
const growth = 50;

const posixText = "/srv/data/users/alice/photo.jpg";
const windowsText = "C:\\srv\\data\\users\\alice\\photo.jpg";
const urlText = "/srv/data/users/alice%20b/photo.jpg";

const folder = append(posix.root, posix.directoryFrom(folders));
const file = posix.file(posix.segment(photo));
const step = posix.directoryFrom(["abc"]);
const posixPath = posix.parse("abs", "file", posixText);
const windowsPath = win32.parse("abs", "file", windowsText);
const urlPath = url.parse("abs", "noTrailingSlash", urlText);

const plainFolder = plainPath("", folders);
const plainFile = plainPath("", [photo]);
const plainStep = plainPath("", ["abc"]);
const plainRoot = plainPath("", []);
const plainPosixPath = plainPosixParse(posixText);
const plainWindowsPath = plainWindowsParse(windowsText);
const plainUrlPath = plainUrlParse(urlText);

const grow = () => {
  const extend = (path: typeof posix.root) => append(path, step);
  return Array.from({ length: growth }).reduce(extend, posix.root);
};
const plainGrow = () => {
  const extend = (path: PlainPath) => plainAppend(path, plainStep);
  return Array.from({ length: growth }).reduce(extend, plainRoot);
};

/**
 * The calls that programs make all the time. Each `usual` is the middle of the
 * ratios that the gate printed for 1.1.0 on the five machines of the check
 * workflow: the square root of the lowest times the highest. Change it only
 * for an intended change of speed.
 */
export const comparedCalls: ReadonlyArray<ComparedCall> = [
  {
    name: "append to a short path",
    usual: 2.1,
    hodos: () => append(folder, file),
    plain: () => plainAppend(plainFolder, plainFile),
  },
  { name: "append 50 times", usual: 1.8, hodos: grow, plain: plainGrow },
  {
    name: "posix.parse",
    usual: 9.7,
    hodos: () => posix.parse("abs", "file", posixText),
    plain: () => plainPosixParse(posixText),
  },
  {
    name: "win32.parse",
    usual: 9,
    hodos: () => win32.parse("abs", "file", windowsText),
    plain: () => plainWindowsParse(windowsText),
  },
  {
    name: "url.parse",
    usual: 3.5,
    hodos: () => url.parse("abs", "noTrailingSlash", urlText),
    plain: () => plainUrlParse(urlText),
  },
  {
    name: "posix.render",
    usual: 1.2,
    hodos: () => posix.render(posixPath),
    plain: () => plainRender(plainPosixPath, "/"),
  },
  {
    name: "win32.render",
    usual: 1.3,
    hodos: () => win32.render(windowsPath),
    plain: () => plainRender(plainWindowsPath, "\\"),
  },
  {
    name: "url.render",
    usual: 1.2,
    hodos: () => url.render(urlPath),
    plain: () => plainUrlRender(plainUrlPath),
  },
  {
    name: "posix.segment",
    usual: 8.5,
    hodos: () => posix.segment(photo),
    plain: () => plainName(photo),
  },
  {
    name: "posix.directoryFrom",
    usual: 12.5,
    hodos: () => posix.directoryFrom(folders),
    plain: () => plainPath("", folders),
  },
  {
    name: "posix.safeUploadSegment",
    usual: 5.9,
    hodos: () => posix.safeUploadSegment(upload),
    plain: () => plainUpload(upload),
  },
];
