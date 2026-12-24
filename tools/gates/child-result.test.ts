import assert from "node:assert/strict";
import { test } from "node:test";
import { childOutput, endedChildOutput } from "./child-result.ts";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { repository } from "./lint-fixtures.ts";

await test("child preload is given as a file URL", () => {
  const output = childOutput(
    ["-e", "console.log(process.execArgv[1])"],
    12_000,
  );
  const expected = pathToFileURL(
    join(repository, "tools/gates/child-reporter.ts"),
  ).href;
  assert.equal(output, expected + "\n");
});

await test("a recorded SIGTERM reports the signal on every system", () => {
  assert.throws(
    () =>
      endedChildOutput({
        pid: 123,
        output: [null, "", ""],
        stdout: "",
        stderr: "",
        signal: "SIGTERM",
        status: null,
      }),
    { name: "Error", message: /child signal SIGTERM/u },
  );
});

await test("child result reports a successful process result", () => {
  assert.equal(
    childOutput(["-e", 'console.log("result")'], 12_000),
    "result\n",
  );
});

await test("child result preserves assertion failures as assertions", () => {
  assert.throws(
    () =>
      childOutput(
        ["-e", 'require("node:assert/strict").fail("fixture")'],
        12_000,
      ),
    { name: "AssertionError", message: /child failed assertion/u },
  );
});

await test("child result reports other exceptions separately", () => {
  assert.throws(
    () =>
      childOutput(
        ["-e", 'throw new Error("AssertionError [ERR_ASSERTION]")'],
        12_000,
      ),
    { name: "Error", message: /child exception/u },
  );
});

await test("child result reports a signal", () => {
  const message =
    process.platform === "win32"
      ? /^child exception or exit 1\n/u
      : /^child signal SIGTERM\n/u;
  assert.throws(
    () => childOutput(["-e", 'process.kill(process.pid, "SIGTERM")'], 12_000),
    { name: "Error", message },
  );
});

await test("child result reports a time limit", () => {
  assert.throws(
    () => childOutput(["-e", "setInterval(() => {}, 1000)"], 1000),
    { name: "Error", message: /child time limit/u },
  );
});
