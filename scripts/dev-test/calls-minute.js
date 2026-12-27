// Dev-only: whether a call's minute is a whole one, and how often one's called off (src/lib/sports/call-fair.ts), over every game of the 2025 season. For
// whoever changes how long a call's open, when one comes, or what's fair on it: run it before and after. Seconds for the season; no server, no database,
// nothing written.
//
//   node scripts/dev-test/calls-minute.js [--ms=60000: how long it's open] [--every=12: only one game in that many] [--off: each one called off, and why]
//
// ESPN files a play some while after it's run, so a call opens that long after its break, and 8 seconds: `LAGS` is how long after, for each of a real
// room's eleven questions (2026-12-25, a night of 382 people). Every call is tried at every one of them. The tapes are call-odds.js's (kept on this PC,
// ~/rfl-tapes/sports; --tapes=<dir>), as ESPN had each game when it was over: a play taken back is told as it ended, never as it was first filed, so
// "back" is counted by its words alone (tests/call-fair.test.js plays one as it happens).
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ROOT = path.resolve(__dirname, "..", "..");
const [EVERY, MS] = [Number(arg("every", "1")), Number(arg("ms", "60000"))];
const TAPES = arg("tapes", path.join(os.homedir(), "rfl-tapes", "sports"));
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const app = (f) => jiti(path.join(ROOT, "src", "lib", "sports", f));
const { sportOf } = app("index.ts");
const { promptsOf, breakOf, offOf, PROMPT_GAP_MS, PROMPT_GAP_S } = app("call-prompt.ts");
const { changesAt, snapOf } = app("call-fair.ts");
const { playersOf } = app("projections.ts");
const { windowFirst } = app("window.ts");
const { keptPlays } = app("final.ts");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const sport = sportOf("football/nfl");
const lines = json(path.join(TAPES, "lines-2025.json"));
const LAGS = [52, 38, 47, 43, 71, 58, 66, 32, 44, 92, 88].map((s) => s * 1_000);

const [by, offs, weeks] = [{}, [], {}];
let [n, games, calls, due, onTime, asked] = [0, 0, 0, 0, 0, 0];
const waits = [];
const count = (k, next, changes) => {
  const r = (by[k] ??= { n: 0, next: 0, changes: 0, dead: 0, had: [] });
  for (const lag of LAGS) (r.n++, (r.next += Number(next >= lag + MS)), (r.changes += Number(changes >= lag + MS)), (r.dead += Number(changes <= lag)), r.had.push(Math.max(0, Math.min(MS, changes - lag)) / 1_000));
};
for (const e of json(path.join(TAPES, "football-nfl-2025.json")).events) {
  const f = path.join(TAPES, "football-nfl-2025", "summaries", `${e.id}.json.gz`);
  if (e.stage !== "regular" || !fs.existsSync(f) || n++ % EVERY) continue;
  weeks[e.week] ??= json(path.join(TAPES, "projections-2025", `${e.week}.json`));
  const s = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const box = sport.readBox(s);
  if (!box) continue;
  games++;
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const plays = sport.timeline(s).filter((p) => !p.final);
  const l = lines[e.id] ?? {};
  // (No injury report: it's as of the day it was kept.)
  const o = { league: "football/nfl", plays, sides, total: l.total ?? null, homeBy: l.spread != null ? -l.spread : null, projections: playersOf(weeks[e.week], sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))), people: Object.values(box.people), injuries: [], calls: [] };
  const kept = keptPlays(plays);
  const out = promptsOf(o);
  // ESPN writes an injury into a play a while after it's filed it: asked before that, it's about somebody who isn't there.
  const before = plays.map((p) => (/injur|questionable|doubtful|ruled out/i.test(p.text) ? { ...p, text: "" } : p));
  for (const q of promptsOf({ ...o, plays: before })) if (offOf(o, q, plays)?.why === "hurt") (asked++, offs.push(`said later ${q.text}`));
  out.forEach((q, j) => {
    calls++;
    const b = breakOf(plays, plays.findIndex((p) => p.id === q.id), sides);
    const w = windowFirst(kept, q.make.part);
    const next = w == null ? Infinity : snapOf(plays.find((p) => p.id === kept[w].id)) - q.at;
    const changes = (changesAt(q, plays) ?? Infinity) - q.at;
    for (const k of ["all of them", `at a ${b.kind}`, `about: ${q.kind}`]) count(k, next, changes);
    const off = offOf(o, q, plays);
    if (off) offs.push(`${off.why.padEnd(5)} ${((off.at - q.at) / 1_000).toFixed(0).padStart(4)} s  ${q.text}  <- ${plays.filter((p) => Date.parse(p.at) >= off.at)[0]?.text.replace(/\s+/g, " ").slice(-170)}`);
    // The count to the next: from the soonest it could come to when it does, and whether the first break after that brings one.
    const to = out[j + 1];
    if (!to || off) return;
    waits.push((to.at - q.at - PROMPT_GAP_MS) / 1_000);
    const first = plays.findIndex((p, i) => Date.parse(p.at) >= q.at + PROMPT_GAP_MS && breakOf(plays, i, sides));
    due++;
    onTime += Number(plays[first]?.id === to.id);
  });
}
const at = (xs, f) => [...xs].sort((x, y) => x - y)[Math.floor(f * (xs.length - 1))];
const pc = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
console.log(`${games} games, ${calls} calls (${(calls / games).toFixed(1)} a game), each opened ${Math.min(...LAGS) / 1_000} to ${Math.max(...LAGS) / 1_000} s after its break and open ${MS / 1_000} s`);
for (const [k, r] of Object.entries(by).sort((a, b) => b[1].n - a[1].n))
  console.log(`  ${k.padEnd(18)} ${String(r.n / LAGS.length).padStart(5)}: its whole time before the next play ${pc(r.next, r.n)}, before one that changes it ${pc(r.changes, r.n)}; one in twenty had under ${at(r.had, 0.05).toFixed(0)} s; begun before it opened ${pc(r.dead, r.n)}`);
console.log(`called off: ${["hurt", "back", "none"].map((w) => `${w} ${offs.filter((x) => x.startsWith(w)).length}`).join(", ")}; and hurt on a play that was filed before it said so, at most ${asked} (${(asked / games).toFixed(2)} a game)`);
if (process.argv.includes("--off")) for (const x of offs.sort()) console.log(`  ${x}`);
console.log(`the next call: ${pc(onTime, due)} come at the first break past ${PROMPT_GAP_MS / 60_000} minutes (the rest wait for ${PROMPT_GAP_S} s of game clock, or for something fair to ask), ${at(waits, 0.5).toFixed(0)} s after the count's done in the middle, one in ten over ${at(waits, 0.9).toFixed(0)}`);
