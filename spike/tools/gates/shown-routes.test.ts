import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "node:util";
import { Equal, Hash } from "effect";
import * as fc from "fast-check";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { closeRoute, describeRoute } from "../../src/domain/route.ts";
import { integer, text } from "../../src/format/conversions.ts";

// `util.inspect` makes the text that `console.log` prints.

const described = () =>
  describeRoute(["users", ":id", { name: "id", as: integer }], {
    page: optional(integer),
    "tag[]": list(text),
  });
const [first, second] = [described(), described()];
assert.ok("success" in first && "success" in second);
const route = first.success;
const again = second.success;

const show = (value: unknown) => inspect(value, { breakLength: Infinity });

await test("console.log shows what a route is", () => {
  const shown =
    "{ path: [ 'users', ':id', { parameter: 'id' } ], "
    + "query: [ 'page', 'tag[]' ], hasTrailingSlash: ";
  assert.equal(show(route), shown + "false }");
  assert.equal(show(closeRoute(route)), shown + "true }");
});

await test("console.log shows what a conversion takes", () => {
  assert.equal(show(integer), "{ shape: 'single', presence: 'required' }");
  assert.equal(
    show(optional(list(text))),
    "{ shape: 'list', presence: 'optional' }",
  );
});

await test("the method that shows a value is no part of it", () => {
  for (const value of [route, integer]) {
    assert.deepEqual(Object.keys(value), []);
    assert.equal(Reflect.ownKeys(value).length, 1);
    const shared: unknown = Object.getPrototypeOf(value);
    assert.equal(Object.isFrozen(shared), true);
    // The shared object is no route and no conversion: it shows as itself.
    assert.match(inspect(shared), /nodejs\.util\.inspect\.custom/u);
    const converted: unknown = Reflect.apply(String, undefined, [value]);
    assert.equal(converted, "[object Object]");
    assert.equal(JSON.stringify(value), "{}");
  }
});

await test("two equal routes stay equal for comparing tools", () => {
  assert.deepEqual(route, again);
  assert.notDeepEqual(route, closeRoute(route));
  assert.equal(Equal.equals(route, again), true);
  assert.equal(Hash.hash(route), Hash.hash(again));
  assert.match(fc.stringify(route), /users/u);
});
