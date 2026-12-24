import {
  asked,
  at,
  badEscape,
  badRoot,
  both,
  dot,
  empty,
  forbidden,
  notAnchor,
  notEnd,
  reads,
} from "./attack-answers.ts";
import {
  decodedOnce,
  escapedInUrl,
  onlyWindowsMeaning,
  ordinaryText,
} from "./attack-reasons.ts";
import type { Because, Group, PathAnswer, PathAttack } from "./attack-types.ts";

const page = asked<"url">("abs", "noTrailingSlash");
const link = asked<"url">("rel", "noTrailingSlash");

/** The strict reader refuses the spelling of the first name. */
const respelled = (lenient: PathAnswer<"url">) => ({
  strict: badEscape(0),
  lenient,
});

/** The two names of a text that both readers accept unchanged. */
const unchanged = (
  names: ReadonlyArray<string>,
  text: string,
  because: Because,
) => both(reads(names, text, because));

/** URL pathnames that try to leave the place or the site. */
export const urlPaths: ReadonlyArray<Group<PathAttack<"url">>> = [
  {
    family: "climbing out",
    attacks: [
      page("up at the start", "/../x", both(at(0, dot("..")))),
      page("up in the middle", "/a/../b", both(at(1, dot("..")))),
      page("up at the end", "/a/..", both(at(1, dot("..")))),
      link("up from a page", "../x", both(at(0, dot("..")))),
    ],
  },
  {
    family: "encoded climbing",
    attacks: [
      page("two escaped dots", "/%2e%2e/x", respelled(at(0, dot("..")))),
      page(
        "two dots escaped in capitals",
        "/%2E%2E/x",
        respelled(at(0, dot(".."))),
      ),
      page("the second dot escaped", "/.%2e/x", respelled(at(0, dot("..")))),
      page("the first dot escaped", "/%2e./x", respelled(at(0, dot("..")))),
      page("an escaped slash", "/..%2Fx", both(at(0, forbidden(2)))),
      page(
        "an escaped slash in small letters",
        "/..%2fx",
        respelled(at(0, forbidden(2))),
      ),
      page("an escaped backslash", "/..%5Cx", both(at(0, forbidden(2)))),
      page("a raw backslash", "/..\\x", both(badEscape(0))),
      page("a %u escape", "/%u002e%u002e/x", both(badEscape(0))),
      page("dots in two bytes", "/%c0%ae%c0%ae/x", both(badEscape(0))),
      page("a slash in two bytes", "/..%c0%afx", both(badEscape(0))),
      page("a backslash in two bytes", "/..%c1%9cx", both(badEscape(0))),
      page("a slash in three bytes", "/..%e0%80%afx", both(badEscape(0))),
      page("a slash in four bytes", "/..%f0%80%80%afx", both(badEscape(0))),
    ],
  },
  {
    family: "double encoding",
    attacks: [
      page(
        "escaped percent signs",
        "/%252e%252e/x",
        unchanged(["%2e%2e", "x"], "/%252e%252e/x", decodedOnce),
      ),
      page(
        "one dot escaped twice",
        "/.%252e/x",
        unchanged([".%2e", "x"], "/.%252e/x", decodedOnce),
      ),
      page(
        "an escaped slash escaped again",
        "/..%252fx",
        unchanged(["..%2fx"], "/..%252fx", decodedOnce),
      ),
      page(
        "every character escaped",
        "/%25%32%65%25%32%65/x",
        respelled(reads(["%2e%2e", "x"], "/%252e%252e/x", decodedOnce)),
      ),
      page("escapes inside an escape", "/%%32%65%%32%65/x", both(badEscape(0))),
    ],
  },
  {
    family: "another way to write a path",
    attacks: [
      page("two slashes inside", "/a//b", both(at(1, empty))),
      page("a dot at the start", "/./x", both(at(0, dot(".")))),
      page("a slash after a file", "/a.php/", both(notEnd("noTrailingSlash"))),
    ],
  },
  {
    family: "a location without its slash",
    attacks: [
      page(
        "a folder name and two dots",
        "/static../x",
        unchanged(["static..", "x"], "/static../x", onlyWindowsMeaning),
      ),
    ],
  },
  {
    family: "path parameters",
    attacks: [
      page(
        "two dots and a semicolon",
        "/..;/x",
        respelled(reads(["..;", "x"], "/..%3B/x", escapedInUrl)),
      ),
      page(
        "the same, escaped",
        "/..%3B/x",
        unchanged(["..;", "x"], "/..%3B/x", escapedInUrl),
      ),
    ],
  },
  {
    family: "NUL",
    attacks: [
      page(
        "a second ending after NUL",
        "/a.php%00.png",
        both(at(0, forbidden(5))),
      ),
    ],
  },
  {
    family: "half a character",
    attacks: [
      page("the first half, escaped", "/%ED%A0%80", both(badEscape(0))),
    ],
  },
  {
    family: "another site",
    attacks: [
      page("two slashes", "//evil.example", both(badRoot)),
      page("three slashes", "///evil.example", both(badRoot)),
      page("a slash and a backslash", "/\\evil.example", both(badEscape(0))),
      page("two backslashes", "\\\\evil.example", both(notAnchor("abs"))),
      page("a tab between slashes", "/\t/evil.example", both(badEscape(0))),
      page(
        "a new line between slashes",
        "/\n/evil.example",
        both(badEscape(0)),
      ),
      page(
        "an escaped tab between slashes",
        "/%09/evil.example",
        both(at(0, forbidden(0))),
      ),
      page(
        "a space before the slashes",
        " //evil.example",
        both(notAnchor("abs")),
      ),
      page(
        "an escaped slash after a slash",
        "/%2Fevil.example",
        both(at(0, forbidden(0))),
      ),
      page("a whole address", "https://evil.example/x", both(notAnchor("abs"))),
      link(
        "a whole address as a link",
        "https://evil.example/x",
        respelled(at(1, empty)),
      ),
      link(
        "a server after a person's name",
        "@evil.example",
        respelled(reads(["@evil.example"], "%40evil.example", escapedInUrl)),
      ),
      link(
        "the rest of a server's name",
        ".evil.example",
        unchanged([".evil.example"], ".evil.example", {
          why: "a name can begin with a dot",
          instead:
            "assign the text to a URL's pathname, and never join it to "
            + "the text of a server",
        }),
      ),
    ],
  },
  {
    family: "a scheme in a relative URL",
    attacks: [
      link(
        "a script",
        "javascript:alert(1)",
        respelled(
          reads(["javascript:alert(1)"], "javascript%3Aalert(1)", escapedInUrl),
        ),
      ),
      link(
        "a scheme without slashes",
        "https:evil.example",
        respelled(
          reads(["https:evil.example"], "https%3Aevil.example", escapedInUrl),
        ),
      ),
    ],
  },
  {
    family: "a query or fragment in a name",
    attacks: [
      page("a query", "/a?b", both(badEscape(0))),
      page("a fragment", "/a#b", both(badEscape(0))),
      page(
        "an escaped query",
        "/a%3Fb",
        unchanged(["a?b"], "/a%3Fb", escapedInUrl),
      ),
      page(
        "an escaped fragment",
        "/a%23b",
        unchanged(["a#b"], "/a%23b", escapedInUrl),
      ),
    ],
  },
  {
    family: "header splitting",
    attacks: [
      page(
        "a second header",
        "/a%0D%0ASet-Cookie%3Ab",
        both(at(0, forbidden(1))),
      ),
      page(
        "the same in small letters",
        "/a%0d%0aSet-Cookie:b",
        respelled(at(0, forbidden(1))),
      ),
    ],
  },
  {
    family: "look-alikes",
    attacks: [
      page(
        "fullwidth dots",
        "/%EF%BC%8E%EF%BC%8E/x",
        unchanged(["\uff0e\uff0e", "x"], "/%EF%BC%8E%EF%BC%8E/x", ordinaryText),
      ),
      page("raw fullwidth dots", "/\uff0e\uff0e/x", both(badEscape(0))),
    ],
  },
  {
    family: "text that runs backwards",
    attacks: [
      page(
        "right to left override",
        "/a%E2%80%AEgpj.exe",
        unchanged(["a\u202egpj.exe"], "/a%E2%80%AEgpj.exe", ordinaryText),
      ),
    ],
  },
];
