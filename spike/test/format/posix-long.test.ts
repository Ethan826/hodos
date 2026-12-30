import assert from "node:assert/strict";
import { test } from "node:test";
import { segmentsOf } from "../../src/domain/path.ts";
import * as posix from "../../src/domain/posix.ts";
import { parseLenient } from "../../src/format/posix-lenient.ts";
import { parse } from "../../src/format/posix-parse.ts";
import { render } from "../../src/format/posix-render.ts";
import { names, sameTexts, textsOf } from "../domain/fixtures.ts";

await test("a path of 200,000 names is written and read back", () => {
  const check = () => {
    const texts = Array<string>(200_000).fill("a").concat("b");
    const text = render(posix.directory(names(posix, texts)));
    assert.equal(text.length, 2 * texts.length);
    const reading = parse("rel", "dir", text);
    assert.ok("success" in reading, "the long text is accepted");
    assert.equal(segmentsOf(reading.success).length, texts.length);
    assert.equal(sameTexts(textsOf(reading.success), texts), true);
    const spread = parseLenient("rel", "dir", text.replaceAll("/", "///"));
    assert.ok("success" in spread, "the long spelling is accepted");
    assert.equal(render(spread.success) === text, true);
  };
  assert.doesNotThrow(check);
});
