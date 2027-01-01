/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a game's clock in the watch along's drawing (src/new/dev/watch-lab/game.ts; docs/design-round/watch-along-one-spec.md, "The clock", 7) on every recorded NFL, NBA, NHL and MLB game there is in
// tests/fixtures/espn: what the button says all the way through, tapped from every play there's been; that one tap after a long wait is past it and never past what comes after; that overtime and the bottom of the 9th
// are never named before the score has; and how near "Your TV says" opens to where somebody really is who's skipped every break and never said. No browser, no server.
//   node scripts/dev-test/watch-lab-game.js
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { sportOf } = jiti(path.join(ROOT, "src/lib/sports/index.ts"));
const g = jiti(path.join(ROOT, "src/new/dev/watch-lab/game.ts"));
const DIR = path.join(ROOT, "tests/fixtures/espn");
const KINDS = { nfl: ["football", "football/nfl"], nba: ["basketball", "basketball/nba"], nhl: ["hockey", "hockey/nhl"], mlb: ["baseball", "baseball/mlb"] };
let wrong = 0;
const no = (what) => (wrong++, console.log(`WRONG ${what}`));
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const at = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
const off = {};
for (const file of fs.readdirSync(DIR)) {
  const m = /^(nfl|nba|nhl|mlb)-\d+\.json$/.exec(file);
  if (!m) continue;
  const [k, league] = KINDS[m[1]], j = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"));
  const plays = sportOf(league).timeline(j).filter((p) => !p.final && p.at);
  if (plays.length < 50) continue;
  const home = j.header.competitions[0].competitors.find((x) => x.homeAway === "home").team.id;
  // After every play there's been: what the button says, and where it goes.
  const said = [];
  plays.forEach((p, i) => {
    const w = g.nextWords(k, plays, { i, go: null }, home), to = g.next(k, plays, { i, go: null });
    if (to && !w) return no(`${file}: after play ${i} there's more, and no button`);
    if (!w || /^Next/.test(w)) return;
    if (!to) return no(`${file}: after play ${i} the button says "${w}", and there's nothing there`);
    said.push(w);
    const there = plays[to.go ?? to.i], part = k === "baseball" ? g.tvSays(k, there) : k === "hockey" && there.period > 4 ? "Shootout" : there.period > (k === "hockey" ? 3 : 4) ? "Overtime" : `${["", "1st", "2nd", "3rd", "4th"][there.period]} ${k === "hockey" ? "period" : "quarter"}`;
    if (part !== w) no(`${file}: "${w}" went to ${part}`);
  });
  // Tapped all the way through, it shows a play only once the one after it has been asked for.
  let taps = 0;
  for (let a = { i: 0, go: null }; (a = g.next(k, plays, a)); taps++) if (a.go !== null && a.go !== a.i + 1) no(`${file}: a tap went to ${a.go} and showed ${a.i}`);
  // After each long wait, one tap.
  let waits = 0, total = 0;
  for (let i = 0; i + 1 < plays.length; i++) {
    const wait = g.when(plays[i + 1]) - g.when(plays[i]);
    if (wait < g.WAIT) continue;
    waits++;
    total += wait;
    const to = g.next(k, plays, { i, go: null });
    if (to && g.when(plays[to.go ?? to.i]) < g.when(plays[i + 1])) no(`${file}: a tap at ${i} is still in the wait`);
  }
  console.log(`${file}: ${plays.length} plays; ${waits} long waits, ${Math.round(total / 60)} min; ${taps} taps from end to end; the button: ${[...new Set(said)].join(", ")}`);
  // Never told: where they are, where ours is, and where the sheet opens. Skipping one takes 15 to 45 seconds.
  const t0 = g.when(plays[0]), takes = plays.map(() => 15 + 30 * rnd());
  for (let i = 5; i < plays.length; i += 3) {
    let secs = 0;
    for (let n = 1; n <= i; n++) { const wait = g.when(plays[n]) - g.when(plays[n - 1]); secs += wait >= g.WAIT ? takes[n] : wait; }
    const guess = g.ifSkipped(k, plays, 0, secs), ours = plays.findLastIndex((p) => g.when(p) - t0 <= secs);
    (off[k] ??= []).push([Math.abs(g.when(plays[guess]) - g.when(plays[i])) / 60, (g.when(plays[i]) - g.when(plays[ours])) / 60]);
  }
  // What's put in is never later than what's on television.
  for (let i = 1; i < plays.length; i++) {
    const p = plays[i], s = p.spot?.sport === "baseball" ? p.spot : null;
    if (p.period > (k === "hockey" ? 3 : k === "baseball" ? 9 : 4) || (k === "baseball" && (p.kind !== "at-bat" || !s))) continue;
    const left = k === "hockey" ? 1200 - p.clock.split(":").reduce((t, x) => t * 60 + Number(x), 0) : null;
    const to = g.toBoard(k, plays, { part: p.period - 1, clock: k === "baseball" ? null : left === null ? p.clock : `${Math.floor(left / 60)}:${left % 60}`, half: p.half ?? undefined, outs: s?.outs });
    if ((to.go ?? to.i) > i) { no(`${file}: ${g.tvSays(k, p)} put in went past it (${to.go ?? to.i}, not ${i})`); break; }
  }
}
for (const [k, all] of Object.entries(off)) console.log(`${k}, every break skipped and never said: our clock is ${at(all.map((x) => x[1]), 0.5).toFixed(0)} min behind in the middle of it, ${at(all.map((x) => x[1]), 0.99).toFixed(0)} by the end; the sheet opens within ${at(all.map((x) => x[0]), 0.5).toFixed(1)} min, 19 in 20 within ${at(all.map((x) => x[0]), 0.95).toFixed(1)}`);
console.log(wrong ? `${wrong} wrong` : "every game's button and clock right");
process.exit(wrong ? 1 : 0);
