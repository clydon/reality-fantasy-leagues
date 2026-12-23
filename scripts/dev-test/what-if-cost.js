// What a replay costs (docs/PLAN-play.md, "Where it runs"): the processor, the memory and the bytes of each kind of game played back over a
// season, in a process of its own as the server would run it. For deciding which are made, how often and where.
//
//   node scripts/dev-test/what-if-cost.js <job.json> [--kinds=pool,guillotine] [--seats=3] [--one] [--heap=200]
//        job.json   what play-wall.ts hands what-if-run.cjs ({ season, seasonId, label, people, users, seed }): real names and faces, so keep it
//                   out of the repo
//        --seats    how many of its people play (made-up ones fill it up); --one: a process a kind, for each one's own memory
//
// Prints a line a kind: processor ms, its size whole and compressed; then the whole run's load time, processor time and peak memory. The live
// server takes 3.2 times this PC's processor time (docs/HOSTING.md).
"use strict";
const { spawnSync } = require("child_process");
const fs = require("fs");
const zlib = require("zlib");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const file = process.argv[2];

if (process.env.WHAT_IF_COST) {
  const t0 = process.cpuUsage();
  const W = require("../../tools/gameplay-bench/preview/what-if.cjs");
  const load = process.cpuUsage(t0);
  const job = JSON.parse(fs.readFileSync(file, "utf8"));
  const seats = Number(arg("seats", String(job.people.length)));
  const people = Array.from({ length: seats }, (_, i) => job.people[i] ?? { id: `seat-${i + 1}`, name: `Seat ${i + 1}` });
  const kinds = arg("kinds").split(",").filter(Boolean);
  const rows = [];
  let was = process.cpuUsage();
  W.playAll(job.season, { people, seed: job.seed, kinds, userOf: (id) => id }, (row, run) => {
    const c = process.cpuUsage(was);
    const text = run ? JSON.stringify(run) : "";
    rows.push({ id: row.id, ok: row.ok, picture: row.picture, cpu: Math.round((c.user + c.system) / 1000), kb: Math.round(text.length / 1024), gz: Math.round(zlib.gzipSync(text).length / 102.4) / 10, why: row.why });
    was = process.cpuUsage();
  });
  console.log(JSON.stringify({ load: Math.round((load.user + load.system) / 1000), cpu: rows.reduce((a, r) => a + r.cpu, 0), peak: Math.round(process.resourceUsage().maxRSS / 1024), rows }));
} else {
  const run = (kinds) => {
    const r = spawnSync(process.execPath, [`--max-old-space-size=${arg("heap", "200")}`, __filename, file, `--kinds=${kinds}`, ...process.argv.slice(3).filter((a) => a.startsWith("--seats"))], { env: { ...process.env, WHAT_IF_COST: "1" }, encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status) throw new Error(r.stderr.slice(-1500));
    return JSON.parse(r.stdout);
  };
  const say = (o) => {
    for (const r of o.rows) console.log(`${r.id.padEnd(14)} ${r.ok ? `${String(r.cpu).padStart(6)} ms  ${String(r.kb).padStart(5)} KB  ${String(r.gz).padStart(5)} KB gz  ${r.picture ?? "-"}` : `can't: ${r.why}`}`);
    console.log(`load ${o.load} ms, played ${o.cpu} ms, peak ${o.peak} MB`);
  };
  if (process.argv.includes("--one")) for (const k of arg("kinds").split(",")) say(run(k));
  else say(run(arg("kinds")));
}
