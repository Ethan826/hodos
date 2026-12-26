import assert from "node:assert/strict";
import { test } from "node:test";
import { format, inspect } from "node:util";
import * as fc from "fast-check";
import { Equal, Hash } from "effect";
import {
  append,
  posix,
  posixPaths,
  url,
  win32,
} from "../../src/facade/index.ts";

// `util.inspect` makes the text that `console.log` prints.

const folder = append(posix.root, posix.directoryFrom(["a", "b c"]));

await test("console.log shows what a path is", () => {
  const text =
    "{ target: 'posix', anchor: 'abs', endpoint: 'dir', "
    + "names: [ 'a', 'b c' ] }";
  assert.equal(inspect(folder, { breakLength: Infinity }), text);
  assert.equal(format(folder), inspect(folder));
  assert.equal(
    inspect(url.file(url.segment("é")), { breakLength: Infinity }),
    "{ target: 'url', anchor: 'rel', endpoint: 'noTrailingSlash', "
      + "names: [ 'é' ] }",
  );
  assert.equal(
    inspect(posixPaths.empty, { breakLength: Infinity }),
    "{ target: 'native', anchor: 'rel', endpoint: 'dir', names: [] }",
  );
});

await test("console.log shows what a name is", () => {
  assert.equal(
    inspect(win32.segment("a.txt")),
    "{ target: 'win32', text: 'a.txt' }",
  );
});

await test("the method that shows a value is no part of it", () => {
  for (const value of [folder, posix.segment("a")]) {
    assert.deepEqual(Object.keys(value), []);
    assert.equal(Reflect.ownKeys(value).length, 1);
    const copy = { ...value };
    assert.equal(Object.getPrototypeOf(copy), Object.prototype);
    const shared: unknown = Object.getPrototypeOf(value);
    assert.equal(Object.isFrozen(shared), true);
    // The shared object is no path and no name, so it shows as itself.
    assert.match(inspect(shared), /nodejs\.util\.inspect\.custom/u);
  }
});

await test("two equal paths stay equal for the tools that compare them", () => {
  const again = append(posix.root, posix.directoryFrom(["a", "b c"]));
  const other = append(posix.root, posix.directoryFrom(["a", "b"]));
  assert.deepEqual(folder, again);
  assert.notDeepEqual(folder, other);
  assert.equal(Equal.equals(folder, again), true);
  assert.equal(Equal.equals(folder, other), false);
  assert.equal(Hash.hash(folder), Hash.hash(again));
  assert.match(fc.stringify(folder), /b c/u);
});
