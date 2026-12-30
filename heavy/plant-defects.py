#!/usr/bin/env python3
"""plant-defects.py <tree> <defects.json> [--parts 3] [--limit 60] [--only <text>,<text>] [--shard <k>/<n>] [--number <i>] [--tests <file>,<file>]

Copies the tree once for each part, plants each defect alone in a copy, and runs the tests there. The tree itself is never changed.
defects.json: {"tests": [...], "slow_tests": [...], "rows": {"<id>": "<row of the task>"}, "unplanted": {"<id>": "<why no defect here can show it>"}, "joined": {"<id>": "<why the cases joined by `or` need one defect only>"}, "defects": [{"file", "old", "new", "row", "append"?}]}
`rows` has every row of the tables of the task: what has to hold, the input domain, and the tests. It refuses to run if a row has neither a defect nor a reason in `unplanted`. It cannot tell whether a row of the task is missing from `rows`, or whether a row joins cases in another way than with `or`.
The slow tests run only for a defect that the others let through. Each defect gives one line at once.
A defect may name its own `tests`. Then only these have to catch it, which shows that a new test file works on its own.
A defect may name the `error` that it must cause, such as RangeError for a full stack. Otherwise an assertion has to fail.
A timeout, a failure of another kind, and a text that does not occur exactly once do not count as caught.
To save compute, use --only after a small change: it plants only the defects whose file or row contains one of the texts. Run all of them once, on the final tree.
A list of defects runs on GitHub alone: on 2026-12-29 it was the heaviest work on this Mac. Use push-heavy.sh.
Here it plants one defect at a time: `--number 3 --tests <one or two test files>`, with at most 20 seconds for each run (owner, 2026-12-29).
--check plants nothing and runs no test. It checks the rows, that each text occurs once in the tree, and that the test files exist. push-heavy.sh does this before a push.
--shard 2/4 plants every fourth defect, from the second. The numbers in the output are those of the whole list.
Exit 0 only if the tests pass without a defect and every defect is caught.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

# Megabytes for each process of Node. Without a limit, a failing comparison of a long list took down three machines on 2026-12-30.
MEMORY = 3000

def run(folder, tests, limit, error="ERR_ASSERTION"):
    if not tests: return "alive", ""
    missing = [t for t in tests if not os.path.exists(os.path.join(folder, t))]
    if missing: return "NO TEST FILE", " ".join(missing)
    child = subprocess.Popen(["node", "--test", *tests], cwd=folder, env={**os.environ, "NODE_OPTIONS": f"--max-old-space-size={MEMORY}"}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try: out, _ = child.communicate(timeout=limit)
    except subprocess.TimeoutExpired:
        os.killpg(child.pid, 9); child.communicate(); return "TIMEOUT", ""
    first = next((l[2:80] for l in out.split("\n") if l.startswith("✖") and "failing tests" not in l), "")
    if child.returncode == 0: return "alive", ""
    if "heap out of memory" in out: return "OUT OF MEMORY", first
    return ("caught" if error in out else "NO " + error), first

def try_one(folder, number, defect, plan, limit):
    begun = time.monotonic()
    path = os.path.join(folder, defect["file"]); text = open(path, encoding="utf8").read()
    if text.count(defect["old"]) != 1: result = ("NOT APPLIED", f"{text.count(defect['old'])} places")
    else:
        open(path, "w", encoding="utf8").write(text.replace(defect["old"], defect["new"]) + defect.get("append", ""))
        try:
            error = defect.get("error", "ERR_ASSERTION")
            own = defect.get("tests")
            result = run(folder, own or plan["tests"], limit, error)
            if result[0] == "alive" and not own: result = run(folder, plan.get("slow_tests", []), limit, error)
        finally: open(path, "w", encoding="utf8").write(text)
    print(number, result[0], defect["file"], repr(defect["new"][:60]), "|", result[1], f"| {time.monotonic() - begun:.0f} s", flush=True)
    return result[0] == "caught"

def main():
    p = argparse.ArgumentParser(); p.add_argument("tree"); p.add_argument("defects"); p.add_argument("--parts", type=int, default=3); p.add_argument("--limit", type=int, default=60); p.add_argument("--only", default="")
    p.add_argument("--shard", default="1/1"); p.add_argument("--number", type=int); p.add_argument("--tests", default=""); p.add_argument("--check", action="store_true")
    a = p.parse_args()
    named = [t for t in a.tests.split(",") if t]
    if os.environ.get("GITHUB_ACTIONS") != "true" and not a.check:
        if a.number is None or not 1 <= len(named) <= 2: sys.exit("REFUSED: here only one defect at a time, with --number and one or two files in --tests. For a list use .superpowers/tools/push-heavy.sh")
        a.parts, a.limit = 1, min(a.limit, 20)
    shard, shards = map(int, a.shard.split("/"))
    if not 1 <= shard <= shards: sys.exit(f"REFUSED: no such shard {a.shard}")
    plan = json.load(open(a.defects, encoding="utf8")); defects = list(enumerate(plan["defects"]))
    if not defects: sys.exit("no defects")
    rows, spared = plan.get("rows", {}), plan.get("unplanted", {}); used = {d.get("row") for _, d in defects}
    bad = [f"a defect has no known row: {d['file']} {d['new'][:40]!r}" for _, d in defects if d.get("row") not in rows]
    bad += [f"no defect for row {k}: {v}" for k, v in rows.items() if k not in used and not spared.get(k)]
    joined = plan.get("joined", {})
    bad += [f"row {k} joins several cases, so split it or give a reason in `joined`: {v}" for k, v in rows.items() if re.search(r"\bor\b", re.sub(r"`[^`]*`", "", v)) and k not in spared and not joined.get(k)]
    bad += [f"unplanted has no such row: {k}" for k in spared if k not in rows]
    if not rows or bad: sys.exit("REFUSED: " + ("\n".join(bad) or "the file lists no rows of the task"))
    if not isinstance(plan.get("tests"), list): sys.exit("REFUSED: the file has no list `tests`")
    if a.check:
        for i, d in defects:
            path = os.path.join(a.tree, d["file"]); places = open(path, encoding="utf8").read().count(d["old"]) if os.path.exists(path) else 0
            if places != 1: bad.append(f"defect {i}, row {d['row']}: its text occurs {places} times in {d['file']}")
            bad += [f"defect {i}, row {d['row']}: no test file {t}" for t in d.get("tests", []) if not os.path.exists(os.path.join(a.tree, t))]
        if bad: sys.exit("REFUSED: " + "\n".join(bad))
        print(f"the list is ready: {len(defects)} defects, {len(rows)} rows"); return
    only = [t for t in a.only.split(",") if t]
    if only:
        defects = [(i, d) for i, d in defects if any(t in d["file"] or t == d["row"] for t in only)]
        print(f"only {len(defects)} of {len(plan['defects'])} defects, for {a.only}", flush=True)
        if not defects: sys.exit("no defect matches --only")
    if a.number is not None: defects = [(i, d) for i, d in defects if i == a.number]
    if named: plan = {**plan, "tests": named, "slow_tests": []}
    defects = defects[shard - 1::shards]
    if not defects: sys.exit("no defect in this shard")
    print(f"shard {a.shard}: {len(defects)} of {len(plan['defects'])} defects", flush=True)
    top = tempfile.mkdtemp(prefix="plant-defects-")
    try:
        copies = []
        for part in range(a.parts):
            copy = os.path.join(top, str(part)); subprocess.run(["cp", "-Rc" if sys.platform == "darwin" else "-R", a.tree, copy], check=True); copies.append(copy)
        clean = run(copies[0], plan["tests"] + plan.get("slow_tests", []), a.limit); print("without a defect:", *clean, flush=True)
        if clean[0] != "alive": sys.exit(1)
        part = lambda n: [try_one(copies[n], i, d, plan, a.limit) for at, (i, d) in enumerate(defects) if at % a.parts == n]
        with ThreadPoolExecutor(a.parts) as pool: caught = sum(map(sum, pool.map(part, range(a.parts))))
    finally: shutil.rmtree(top)
    print(f"caught {caught} of {len(defects)}"); sys.exit(caught != len(defects))
main()
