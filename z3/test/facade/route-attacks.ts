import type { UnreadableRoute } from "../../src/facade/routes/index.ts";
import type { Advisory } from "./attack-types.ts";

/** The routes that the attacks aim at. */
export type Aim = "page" | "admin" | "search";

/** What a reader must answer: its failure, or the values that it gives. */
export type Answer =
  | { readonly refused: UnreadableRoute }
  | {
      readonly path?: object;
      readonly query?: object;
      readonly unknown?: ReadonlyArray<readonly [string, string]>;
    };

/** One URL, with the answers of the exact and of the lenient reader. */
export interface RouteAttack {
  readonly attack: string;
  readonly aim: Aim;
  readonly url: string;
  readonly strict: Answer;
  readonly lenient: Answer;
}

/** Attacks of one kind, with the advisories of others who had the fault. */
interface Family {
  readonly advisories: ReadonlyArray<Advisory>;
  readonly attacks: ReadonlyArray<RouteAttack>;
}

const refused = (error: UnreadableRoute) => ({ refused: error });
const other = refused({ code: "OtherSpelling" });
const otherName = (position: number) =>
  refused({ code: "NoMatch", problem: "otherName", position });
const otherEnd = refused({ code: "NoMatch", problem: "trailingSlash" });
const unknown = refused({ code: "UnknownParameter" });
const badName = (position: number) =>
  refused({
    code: "InvalidPath",
    reason: { code: "InvalidEncoding", position },
  });
const badRoot = refused({
  code: "InvalidPath",
  reason: { code: "InvalidRoot" },
});
const slashIn = (position: number, index: number) =>
  refused({
    code: "InvalidPath",
    reason: {
      code: "InvalidName",
      position,
      reason: { code: "ForbiddenCharacter", index },
    },
  });
const empty = (position: number) =>
  refused({
    code: "InvalidPath",
    reason: { code: "InvalidName", position, reason: { code: "EmptySegment" } },
  });
const dots = (position: number) =>
  refused({
    code: "InvalidPath",
    reason: {
      code: "InvalidName",
      position,
      reason: { code: "DotSegment", text: ".." },
    },
  });
const repeated = refused({
  code: "InvalidQuery",
  failures: [{ code: "RepeatedParameter", name: "q" }],
});
const control = (index: number) => refused({ code: "ControlCharacter", index });
const broken = (index: number) => refused({ code: "InvalidEncoding", index });

const row = (
  aim: Aim,
  attack: string,
  url: string,
  strict: Answer,
  lenient: Answer = strict,
): RouteAttack => ({ aim, attack, url, strict, lenient });

const found = (q: string): Answer => ({ query: { q } });

/** The lenient reader gives back what the route does not declare. */
const extra = (...pairs: ReadonlyArray<readonly [string, string]>): Answer => ({
  unknown: pairs,
});

/** The attack families of a route, each a known fault of other libraries. */
export const routeAttacks: Readonly<Record<string, Family>> = {
  "a guard and a router read one path in two ways": {
    advisories: [
      "CVE-2025-64765",
      "CVE-2026-59731",
      "CVE-2026-54281",
      "CVE-2026-53721",
      "CVE-2026-111757",
    ],
    attacks: [
      row("admin", "an escaped letter", "/%61dmin", other, {}),
      row("admin", "another case", "/Admin", otherName(0)),
      row("admin", "a slash at the end", "/admin/", otherEnd),
      row("admin", "an escape of a percent sign", "/%2561dmin", otherName(0)),
      row("admin", "two slashes at the start", "//admin", badRoot),
      row("admin", "two slashes at the end", "/admin//", empty(1)),
      row("admin", "a dot name before it", "/x/../admin", dots(1)),
      row("admin", "an escaped dot name", "/x/%2e%2e/admin", dots(1)),
      row("admin", "a part after a semicolon", "/admin;a=1", otherName(0)),
      row("page", "an escaped slash", "/p/a%2Fb", slashIn(1, 1)),
      row("page", "an escaped backslash", "/p/a%5Cb", slashIn(1, 1)),
      row("page", "a raw backslash", "/p/a\\b", badName(1)),
      row("page", "a slash that is escaped twice", "/p/a%252Fb", {
        path: { id: "a%2Fb" },
      }),
      row("page", "a slash in too many bytes", "/p/%C0%AF", badName(1)),
    ],
  },
  "the query and the fragment are confused": {
    advisories: ["CVE-2026-84363"],
    attacks: [
      row(
        "search",
        "a parameter after a fragment",
        "/s?q=a#&q=b",
        refused({ code: "Fragment", index: 6 }),
      ),
      row(
        "search",
        "a fragment before the query",
        "/s#?q=a",
        refused({ code: "Fragment", index: 2 }),
      ),
      row("search", "two question marks", "/s?q=a?q=b", other, found("a?q=b")),
      row("search", "an escaped fragment", "/s?q=a%23b", found("a#b")),
      row("search", "an escaped question mark", "/s%3Fq=a", otherName(0)),
    ],
  },
  "a semicolon separates parameters": {
    advisories: ["CVE-2021-23336"],
    attacks: [
      row("search", "a semicolon", "/s?q=a;q=b", other, found("a;q=b")),
      row("search", "an escaped semicolon", "/s?q=a%3Bq", found("a;q")),
      row("search", "an escaped ampersand", "/s?q=a%26q%3Db", found("a&q=b")),
    ],
  },
  "a parameter occurs twice": {
    advisories: [],
    attacks: [
      row("search", "twice the same", "/s?q=a&q=a", repeated),
      row("search", "once with an escaped name", "/s?%71=a&q=b", repeated),
      row("search", "in brackets as well", "/s?q[]=b&q=a", unknown, {
        ...found("a"),
        ...extra(["q[]", "b"]),
      }),
      row("search", "in another case as well", "/s?Q=b&q=a", unknown, {
        ...found("a"),
        ...extra(["Q", "b"]),
      }),
    ],
  },
  "a name changes an object": {
    advisories: ["CVE-2022-24999", "CVE-2021-20087", "CVE-2020-7719"],
    attacks: [
      row(
        "search",
        "the prototype",
        "/s?__proto__=x&constructor=y",
        unknown,
        extra(["__proto__", "x"], ["constructor", "y"]),
      ),
      row(
        "search",
        "a path to the prototype",
        "/s?__proto__[a]=x&a.__proto__.b=y",
        unknown,
        extra(["__proto__[a]", "x"], ["a.__proto__.b", "y"]),
      ),
    ],
  },
  "a number is a name": {
    advisories: ["CVE-2026-101896"],
    attacks: [
      row(
        "search",
        "numbers out of order",
        "/s?2=x&1=y",
        unknown,
        extra(["2", "x"], ["1", "y"]),
      ),
      row(
        "search",
        "the greatest index",
        "/s?tag[4294967294]=x",
        unknown,
        extra(["tag[4294967294]", "x"]),
      ),
    ],
  },
  "a list has a second form": {
    advisories: ["CVE-2025-15284", "CVE-2026-2391", "CVE-2026-82562"],
    attacks: [
      row("search", "commas", "/s?tag=a,b", other, { query: { tag: ["a,b"] } }),
      row(
        "search",
        "brackets",
        "/s?tag[]=a&tag[]=b",
        unknown,
        extra(["tag[]", "a"], ["tag[]", "b"]),
      ),
    ],
  },
  "a path leads to another server": {
    advisories: ["CVE-2026-40181", "CVE-2026-53669", "CVE-2026-139997"],
    attacks: [
      row("page", "two slashes", "//evil.example/p", badRoot),
      row("page", "a slash and a backslash", "/\\evil.example", badName(0)),
      row("page", "a tab between slashes", "/\t/evil.example", control(1)),
      row(
        "page",
        "a whole URL",
        "https://evil.example/p/a",
        refused({
          code: "InvalidPath",
          reason: { code: "WrongAnchor", expected: "abs" },
        }),
      ),
      row(
        "page",
        "a script",
        "javascript:alert(1)",
        refused({
          code: "InvalidPath",
          reason: { code: "WrongAnchor", expected: "abs" },
        }),
      ),
    ],
  },
  "bad bytes stop the program": {
    advisories: ["CVE-2026-128117"],
    attacks: [
      row("search", "a broken escape", "/s?q=%zz", broken(5)),
      row("search", "a cut escape", "/s?q=a%", broken(6)),
      row("search", "a slash in too many bytes", "/s?q=%C0%AF", broken(5)),
      row("search", "an escaped half of a pair", "/s?q=%ED%A0%80", broken(5)),
      row("search", "half of a pair", "/s?q=\ud800", broken(5)),
      row("page", "a broken escape in the path", "/p/%zz", badName(1)),
      row("search", "a new line", "/s?q=a\nb", control(6)),
      row("page", "an escaped zero byte", "/p/%00", slashIn(1, 0)),
    ],
  },
};
