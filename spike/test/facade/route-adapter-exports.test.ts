import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/routes/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/routes/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/routes/index.ts";
import * as main from "../../src/facade/routes/index.ts";
import { untyped } from "../format/returns.ts";
import { retagged } from "./route-adapter-results.ts";
import { descriptionRefusals } from "./route-description-failures.ts";
import { refusals } from "./route-failures.ts";
import { odd } from "./route-odd-values.ts";
import { thrownBy } from "./thrown.ts";

// The adapters have few lines of their own, so nothing generates them. This
// file compares them instead. If the main entry gets a function, or an adapter
// loses one, a test here fails until all of the entries agree.

const adapters = { forEffect, forFpTs, forNeverthrow };
/** What an adapter writes for its library. Every other export is shared. */
const own = ["parse", "parseLenient", "render", "renderUrl"];

/** The name without `safe`, so `safeRender` gives `render`. */
const plainName = (name: string) =>
  name.replace(/^safe(.)/u, (_, first: string) => first.toLowerCase());

const names = [...new Set(Object.keys(main).map(plainName))].sort();

for (const [adapter, entry] of Object.entries(adapters)) {
  await test(`${adapter} has every function under its plain name`, () => {
    assert.deepEqual(Object.keys(entry).sort(), names);
  });

  await test(`${adapter} shares all but its own functions`, () => {
    const exported = new Map<string, unknown>(Object.entries(main));
    const differing = Object.entries(entry)
      .filter(([name, value]) => !Object.is(value, exported.get(name)))
      .map(([name]) => name);
    const expected =
      entry === forNeverthrow ? own : ["describeFailure", ...own];
    assert.deepEqual(differing.sort(), expected);
  });

  await test(`${adapter} throws a wrong description with its code`, () => {
    const { append, integer, param, pattern, route } = entry;
    const { conversionFaults, parts, withTrailingSlash, withoutQuery } = entry;
    const user = route([param("id", integer)]);
    const notARoute = { code: "NotARoute" };
    const rows: ReadonlyArray<readonly [() => unknown, object]> = [
      [
        () => untyped(route, [".."]),
        {
          code: "InvalidFixedName",
          position: 0,
          reason: { code: "DotSegment", text: ".." },
        },
      ],
      [() => untyped(append, user, user), { code: "RepeatedName", name: "id" }],
      [() => pattern(route(["a b"])), { code: "NoCommonPattern" }],
      [() => untyped(parts, {}), notARoute],
      [() => untyped(withoutQuery, {}), notARoute],
      [() => untyped(withTrailingSlash, {}), notARoute],
      [() => untyped(conversionFaults, integer, 7), { code: "NotAList" }],
    ];
    for (const [call, cause] of rows)
      assert.deepEqual(thrownBy(call).cause, cause);
  });
}

await test("Effect and fp-ts describe a failure with the same function", () => {
  assert.equal(forEffect.describeFailure, forFpTs.describeFailure);
});

for (const { error, sentence } of [...refusals, ...descriptionRefusals]) {
  await test("a tagged failure says: " + sentence, () => {
    const { describeFailure } = forEffect;
    assert.equal(untyped(describeFailure, retagged(error)), sentence);
    // The cause of what `route` throws has `code`, and gets its sentence too.
    assert.equal(untyped(describeFailure, error), sentence);
  });
}

await test("describeFailure answers what is no failure", () => {
  const unknown = "This is not a failure that this version of Hodos knows.";
  const later = [{ _tag: "Later" }, { _tag: "toString" }, { _tag: 7 }];
  for (const value of [...odd, ...later])
    assert.equal(untyped(forEffect.describeFailure, value), unknown);
});

await test("describeFailure leaves its failure as it was", () => {
  const failure = Object.freeze({
    _tag: "InvalidPath",
    reason: Object.freeze({ _tag: "InvalidRoot" }),
  });
  assert.equal(
    untyped(forFpTs.describeFailure, failure),
    untyped(main.describeFailure, {
      code: "InvalidPath",
      reason: { code: "InvalidRoot" },
    }),
  );
});

await test("describeFailure reads a failure with non-enumerable fields", () => {
  const reason = Object.defineProperty({}, "_tag", { value: "InvalidRoot" });
  const failure = Object.defineProperties(
    {},
    {
      _tag: { value: "InvalidPath" },
      reason: { value: reason },
    },
  );
  assert.equal(
    untyped(forEffect.describeFailure, failure),
    "The path of the URL cannot be read. "
      + "It does not start with exactly one slash.",
  );
});

await test("describeFailure reads a failure with inherited fields", () => {
  class Failure {
    readonly #fragment = { tag: "Fragment", index: 3 } as const;

    get _tag(): "Fragment" {
      return this.#fragment.tag;
    }

    get index(): number {
      return this.#fragment.index;
    }
  }
  assert.equal(
    forFpTs.describeFailure(new Failure()),
    'The URL has a "#", and a route has no fragment. It is at index 3.',
  );
});
