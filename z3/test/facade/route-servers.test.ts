import assert from "node:assert/strict";
import { test } from "node:test";
import { Array as Arr, Effect, Layer, ManagedRuntime, Ref } from "effect";
import * as inEffect from "./route-server-effect.ts";
import * as inFpTs from "./route-server-fp-ts.ts";
import * as inNeverthrow from "./route-server-neverthrow.ts";
import { badRequest, broken, exchanges, notFound } from "./route-server.ts";

/** The one place where these tests run an Effect. */
const runtime = ManagedRuntime.make(Layer.empty);

/** Runs the program with a log that keeps its lines. */
const observed = Effect.fn("observed")(function* (url: string) {
  const lines = yield* Ref.make<ReadonlyArray<string>>([]);
  const write = (line: string) => Ref.update(lines, Arr.append(line));
  const logs = Layer.succeed(inEffect.Log, { write });
  const answer = yield* Effect.provide(inEffect.handle({ url }), logs);
  return { answer, log: yield* Ref.get(lines) };
});

await test("expected responses are independent of the servers' replies", () => {
  const replies = [notFound, badRequest, broken];
  for (const { url, answer } of exchanges) {
    assert.ok(!replies.includes(answer), `${url} reuses a server response`);
  }
});

for (const { url, answer, log } of exchanges) {
  await test("a server with Effect answers " + url, async () => {
    const seen = await runtime.runPromise(observed(url));
    assert.deepEqual(seen, { answer, log });
  });

  await test("a server with fp-ts answers " + url, () => {
    assert.deepEqual(inFpTs.handle({ url })(), [answer, log]);
  });

  await test("a server with neverthrow answers " + url, () => {
    const lines: Array<string> = [];
    const write = (line: string) => {
      lines.push(line);
    };
    assert.deepEqual(inNeverthrow.handle(write)({ url }), answer);
    assert.deepEqual(lines, log);
  });
}
