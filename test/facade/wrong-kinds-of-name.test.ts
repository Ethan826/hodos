import assert from "node:assert/strict";
import { test } from "node:test";
import {
  posix,
  posixPaths,
  segmentsOf,
  textOf,
  url,
  win32,
} from "../../src/facade/index.ts";
import {
  callWith,
  errorWith,
  names,
  samples,
  strangers,
} from "./wrong-kinds.ts";

// TypeScript refuses the wrong calls in this file, so they go through
// `Reflect.apply`.

const targets = { posix, win32, url, native: posixPaths };
const extension = posix.extension("txt");
const paths = samples.map(({ path }) => path);
const notNames = [...strangers, ...paths, extension];
const refused = (fields = {}) => errorWith({ code: "NotAName", ...fields });

await test("textOf takes a name of any target and nothing else", () => {
  for (const name of Object.values(names))
    assert.equal(callWith(textOf, name)(), "a");
  for (const value of notNames)
    assert.throws(callWith(textOf, value), refused());
});

for (const [target, module] of Object.entries(targets)) {
  const own = module.segment("own");
  const extended = (kind: unknown, name: unknown) => () =>
    callWith(callWith(module.withExtension, kind)(), name)();
  const others = Object.entries(names)
    .filter(([other]) => other !== target)
    .map(([, name]) => name);

  await test(target + " file and withExtension take their own names", () => {
    for (const value of [...notNames, ...others]) {
      assert.throws(callWith(module.file, value), refused());
      assert.throws(extended(extension, value), refused());
    }
  });

  await test(target + " directory gives the position of the first", () => {
    for (const value of [...notNames, ...others]) {
      const list = [own, own, value, "x"];
      const make = callWith(module.directory, list);
      assert.throws(make, refused({ position: 2 }));
    }
    const first = callWith(module.directory, ["x", own]);
    assert.throws(first, refused({ position: 0 }));
  });

  await test(target + " directory refuses a hole", () => {
    const refusal = errorWith({ code: "NotAList" });
    const holed = [own, own, own];
    Reflect.deleteProperty(holed, "1");
    assert.throws(callWith(module.directory, holed), refusal);
    assert.throws(callWith(module.directory, new Array(3)), refusal);
    // The hole is found first, wherever the item that is no name stands.
    const both: Array<unknown> = ["x"];
    both[2] = own;
    assert.throws(callWith(module.directory, both), refusal);
  });

  await test(target + " directory ignores a property beside the names", () => {
    const shadows = { map: "x", slice: "x", findIndex: "x", constructor: "x" };
    const list = Object.assign([own], { extra: "x", "1.5": "x", ...shadows });
    const made = callWith(module.directory, list)();
    assert.deepEqual(callWith(segmentsOf, made)(), [own]);
  });

  await test(target + " directory reads a name that loops do not see", () => {
    const hide = (value: unknown) =>
      Object.defineProperty([own, value], 1, { enumerable: false });
    const made = callWith(module.directory, hide(own))();
    assert.deepEqual(callWith(segmentsOf, made)(), [own, own]);
    const make = callWith(module.directory, hide("x"));
    assert.throws(make, refused({ position: 1 }));
  });

  await test(target + " withExtension waits for the name", () => {
    for (const value of strangers)
      assert.equal(typeof callWith(module.withExtension, value)(), "function");
  });

  await test(target + " withExtension refuses what is no extension", () => {
    for (const value of [...strangers, ...paths, own]) {
      const refusal = errorWith({ code: "NotAnExtension" });
      assert.throws(extended(value, own), refusal);
      assert.throws(extended(value, "x"), refusal);
    }
  });
}
