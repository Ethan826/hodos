import {
  asked,
  at,
  badEscape,
  badRoot,
  both,
  cited,
  dot,
  empty,
  forbidden,
  reads,
} from "./attack-answers.ts";
import { onlyWindowsMeaning } from "./attack-reasons.ts";
import type {
  Advisory,
  Group,
  PathAnswer,
  PathAttack,
} from "./attack-types.ts";

const page = asked<"url">("abs", "noTrailingSlash");

/** The strict reader refuses the spelling of the first name. */
const respelled = (lenient: PathAnswer<"url">) => ({
  strict: badEscape(0),
  lenient,
});

/** A backslash in a request, escaped or not. */
const backslashes: ReadonlyArray<Advisory> = [
  "GHSA-frvp-7c67-39w9",
  "CVE-2026-126210",
  "CVE-2026-126357",
];

/** An escaped slash beside a climb. */
const slashes: ReadonlyArray<Advisory> = [
  "CVE-2024-29180",
  "CVE-2024-49770",
  "CVE-2026-44373",
];

/** An empty name or a dot name in a request. */
const emptyNames: ReadonlyArray<Advisory> = ["CVE-2026-7120", "CVE-2026-28414"];

/** A denied file with a dot name or a backslash after it. */
const deniedFiles: ReadonlyArray<Advisory> = [
  "CVE-2025-46565",
  "CVE-2025-62522",
];

/** A query or a fragment left in the path. */
const leftQuery: ReadonlyArray<Advisory> = [
  "CVE-2025-30208",
  "CVE-2025-31486",
  "CVE-2025-32395",
];

/** The name of a stream after the name of a file. */
const streamSuffix: ReadonlyArray<Advisory> = [
  "CVE-2026-53571",
  "CVE-2024-12217",
];

/** URL texts from advisories of 2023 to 2026. */
export const urlAdvisories: ReadonlyArray<Group<PathAttack<"url">>> = [
  {
    family: "encoded climbing",
    attacks: [
      cited(
        backslashes,
        page(
          "an escaped backslash in a name",
          "/admin%5Csecret.txt",
          both(at(0, forbidden(5))),
        ),
      ),
      cited(
        backslashes,
        page("a raw backslash in a name", "/admin\\secret", both(badEscape(0))),
      ),
      cited(
        backslashes,
        page(
          "a climb between raw backslashes",
          "/public\\..\\admin/secret",
          both(badEscape(0)),
        ),
      ),
      cited(
        backslashes,
        page(
          "a climb between escaped backslashes",
          "/app/public%5C..%5Cadmin/secret",
          both(at(1, forbidden(6))),
        ),
      ),
      cited(
        slashes,
        page(
          "escaped slashes between climbs",
          "/public/..%2f..%2f..%2f..%2f../etc/passwd",
          { strict: badEscape(1), lenient: at(1, forbidden(2)) },
        ),
      ),
      cited(
        slashes,
        page(
          "an escaped slash before a climb",
          "/poc%2f../.env",
          respelled(at(0, forbidden(3))),
        ),
      ),
      cited(
        slashes,
        page(
          "an escaped slash after a climb",
          "/api/orders/..%2fadmin%2fconfig.json",
          { strict: badEscape(2), lenient: at(2, forbidden(2)) },
        ),
      ),
    ],
  },
  {
    family: "another way to write a path",
    attacks: [
      cited(
        emptyNames,
        page("two slashes at the start", "//file", both(badRoot)),
      ),
      cited(
        emptyNames,
        page("a dot and a file at the start", "/./file", both(at(0, dot(".")))),
      ),
      cited(
        emptyNames,
        page(
          "two slashes before a folder",
          "/static//windows/win.ini",
          both(at(1, empty)),
        ),
      ),
      cited(
        deniedFiles,
        page("a dot after a denied file", "/.env/.", both(at(1, dot(".")))),
      ),
      cited(
        deniedFiles,
        page("a backslash after a denied file", "/.env\\", both(badEscape(0))),
      ),
    ],
  },
  {
    family: "another site",
    attacks: [
      cited(
        ["CVE-2024-38472"],
        page(
          "two escaped backslashes",
          "/%5C%5Cattacker-server/path/to",
          both(at(0, forbidden(0))),
        ),
      ),
    ],
  },
  {
    family: "a query or fragment in a name",
    attacks: [
      cited(
        leftQuery,
        page("a query after an open file", "/@fs/tmp/secret.txt?import&raw??", {
          strict: badEscape(0),
          lenient: badEscape(2),
        }),
      ),
      cited(
        leftQuery,
        page("a query before a climb", "/@fs/x/?/../../etc/passwd", {
          strict: badEscape(0),
          lenient: badEscape(2),
        }),
      ),
      cited(
        leftQuery,
        page("a fragment before a climb", "/@fs/x/#/../../etc/passwd", {
          strict: badEscape(0),
          lenient: badEscape(2),
        }),
      ),
    ],
  },
  {
    family: "streams",
    attacks: [
      cited(
        streamSuffix,
        page(
          "the main stream of a denied file",
          "/.env::$DATA",
          respelled(
            reads([".env::$DATA"], "/.env%3A%3A%24DATA", onlyWindowsMeaning),
          ),
        ),
      ),
    ],
  },
];
