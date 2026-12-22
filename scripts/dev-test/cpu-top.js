// Dev-only: a CPU profile (cpu-cost.js read --profile, or node --cpu-prof) told in lines: where the time goes, by function, its own and with
// what it calls, as a share of the work done (idle left out), and per read when --times says how many it held (docs/PLAN-speed.md step 3).
//
//   node scripts/dev-test/cpu-top.js <file.cpuprofile> [--times=12] [--top=45] [--under=<function name>]   (--under: only what it calls)
"use strict";
const fs = require("fs");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const p = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const TIMES = Number(arg("times", "1"));
const TOP = Number(arg("top", "45"));
const UNDER = arg("under", "");
const by = new Map(p.nodes.map((n) => [n.id, n]));
for (const n of p.nodes) n.ms = 0;
p.samples.forEach((id, i) => (by.get(id).ms += p.timeDeltas[i] / 1000));
const name = (n) => `${n.callFrame.functionName || "(anonymous)"} ${n.callFrame.url.replace(/^.*[\/]/, "").slice(0, 28)}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber}`;
const own = new Map();
const all = new Map();
let total = 0;
const root = p.nodes[0];
const walk = (n, on, inside) => {
  const k = name(n);
  if (/^\((idle|program)\)/.test(k)) return 0;
  const here = inside || !UNDER || n.callFrame.functionName === UNDER;
  let t = here ? n.ms : 0;
  if (here) own.set(k, (own.get(k) ?? 0) + n.ms);
  const first = !on.has(k);
  if (first) on.add(k);
  for (const c of n.children ?? []) t += walk(by.get(c), on, here);
  if (first) {
    on.delete(k);
    if (here) all.set(k, (all.get(k) ?? 0) + t);
  }
  return t;
};
total = walk(root, new Set(), false);
const show = (m, words) => {
  console.log(`\n${words}`);
  for (const [k, ms] of [...m].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${(ms / TIMES).toFixed(1).padStart(8)} ms ${((100 * ms) / total).toFixed(1).padStart(5)}%  ${k}`);
};
console.log(`${(total / TIMES).toFixed(0)} ms of work a read`);
show(all, "with what it calls");
show(own, "its own");
