// Lowest microseconds per call. "copied" builds the URL in each call, as the workload does.
import { safeParseLenient, route, optional, text } from "../src/facade/routes/index.ts";
const search = route(["s"], { q: optional(text) });
const us = (f: () => unknown) => {
  let best = Infinity;
  for (let r = 0; r < 7; r += 1) {
    const t = performance.now();
    let k = 0;
    while (performance.now() - t < 25) { f(); k += 1; }
    best = Math.min(best, ((performance.now() - t) * 1000) / k);
  }
  return best.toFixed(1).padStart(12);
};
console.log(process.version, process.arch, "size, reader, reader copied, copy and indexOf");
for (const n of [16384, 32768, 65536, 131072, 262144, 524288, 1048576, 2097152]) {
  const query = "a".repeat(n) + "#";
  const url = "/s?" + query;
  url.indexOf("#");
  console.log(String(n).padStart(9), us(() => safeParseLenient(search, url)), us(() => safeParseLenient(search, "/s?" + query)), us(() => ("/s?" + query).indexOf("#")));
}
