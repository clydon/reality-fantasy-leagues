// Dev-only: where everyone's points end on the mid-game calls (src/lib/sports/call-points.ts; docs/design-round/calls-points.md), by how
// they play: every recorded game's calls as the picker asks them, open and settled at the game's own times, bet by the app's own ledger.
//   what happened   each way of playing over the recorded games, with how each call really came out
//   dealt again     the same calls with every result drawn from the odds it was asked at, --deals times in all: what the rules alone do
//   the odds off    the same, with every first answer truly likelier than it said by --off points: what a wrong fit would pay
//   the couch       three, and twelve, dealt again: how often one playing each way has the most at the end
// No server, no database, nothing written.
//
//   node scripts/dev-test/call-points-economy.js [--keep=.ui-atlas/midgame/week15 (call-prompts-replay.js --keep saves it)] [--deals=2000] [--off=6]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");
const { ledgerOf, START } = jiti("../../src/lib/sports/call-points.ts");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const KEEP = path.resolve(arg("keep", path.join(ROOT, ".ui-atlas/midgame/week15")));
const DEALS = Number(arg("deals", "2000"));
const OFF = Number(arg("off", "6"));
const FIXED = ["nfl-401872958.json", "nfl-401873017.json", "nfl-401873105.json"].map((f) => path.join(ROOT, "tests", "fixtures", "espn", f));
const kept = fs.existsSync(KEEP) ? fs.readdirSync(KEEP) : [];
const sleeper = kept.find((f) => /^sleeper-/.test(f));
const rows = sleeper ? JSON.parse(fs.readFileSync(path.join(KEEP, sleeper), "utf8")) : [];
const sport = sportOf("football/nfl");

/** A game's calls: when each was asked, its odds, when it was settled and how. */
const games = [...kept.filter((f) => /^\d+\.json$/.test(f)).map((f) => path.join(KEEP, f)), ...FIXED].map((file) => {
  const s = JSON.parse(fs.readFileSync(file, "utf8"));
  const plays = sport.timeline(s).filter((p) => !p.final);
  const people = Object.values(sport.readBox(s).people);
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation })).reverse();
  const pc = s.pickcenter?.[0];
  let projections = FIXED.includes(file) ? [] : playersOf(rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr })));
  if (!projections.length) projections = people.map((p) => ({ name: p.name, side: p.team, position: null, PYDS: 230, RYDS: 55, RECYDS: 55 }));
  const end = Math.max(...plays.map((p) => Date.parse(p.at) || 0));
  return promptsOf({ league: "football/nfl", plays, sides, total: pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections, people, injuries: [], calls: [] }).map((x) => {
    let v = null;
    for (let i = plays.findIndex((p) => p.id === x.id); i < plays.length && !v?.answer; i++) v = standingOf(x.make, plays.slice(0, i + 1), false);
    if (!v.answer) v = standingOf(x.make, plays, true);
    return { kind: x.kind, late: plays.find((p) => p.id === x.id).period >= 4, at: x.at, odds: x.odds, came: v.answer, settled: v.at ?? end };
  });
});

// ---- how people play: what they say; what they put on it, of what's left (null: they let it go) ----
const by = (dir) => (c) => Object.keys(c.odds).sort((a, b) => dir * (c.odds[a] - c.odds[b]))[0];
const likelier = by(-1);
const longer = by(1);
const either = (c, r) => Object.keys(c.odds)[r() < 0.5 ? 0 : 1];
const first = (c) => Object.keys(c.odds)[0];
const WAYS = {
  "20 on everything, either answer": [either, () => 20],
  "20, always the likelier": [likelier, () => 20],
  "20, always the longer": [longer, () => 20],
  "20, always yes (or the first)": [first, () => 20],
  "20, answering half": [either, (o) => (o.r() < 0.5 ? null : 20)],
  "10 on everything": [either, () => 10],
  "40 on everything": [either, () => 40],
  "40 on everything, the longer": [longer, () => 40],
  "40 on the first four, then 20": [either, (o) => (o.n < 4 ? 40 : 20)],
  "40 till ahead, then rests": [longer, (o) => (o.bank > START ? null : 40)],
  "20, then 40 in the 4th quarter": [either, (o) => (o.late ? 40 : 20)],
  "20, then 40 late while behind": [either, (o) => (o.late && o.bank < 230 ? 40 : 20)],
  "10, then 40 in the 4th quarter": [either, (o) => (o.late ? 40 : 10)],
  "doubles up after each miss": [either, (o) => Math.min(40, 10 * 2 ** o.missed)],
};
const names = Object.keys(WAYS);

/** How many times over a bet counts in the 4th quarter. */
const RULES = { "10/20/40": { late: 1 }, "the same, double in the 4th": { late: 2 } };
let RULE = RULES["10/20/40"];

/** One person's night. */
function play(calls, way, r) {
  const [say, put] = WAYS[way];
  const mine = [];
  let [out, n] = [null, 0];
  calls.forEach((c, i) => {
    // As they'd have it at this break: what's settled by now is.
    const now = ledgerOf(mine.map((x) => (x.settled <= c.at ? x : { ...x, right: null, off: false })), "me");
    if (now.left <= 0 && out == null) out = i;
    const done = mine.filter((x) => x.settled <= c.at && !x.off).reverse();
    const hit = done.findIndex((x) => x.right.includes(x.answers[0].answer));
    const bet = put({ left: now.left, bank: now.bank, r, n, last: i === calls.length - 1, late: c.late, missed: hit < 0 ? done.length : hit });
    if (bet == null) return;
    n++;
    mine.push({ at: c.at, odds: c.odds, right: c.came === "off" ? null : [c.came], off: c.came === "off", settled: c.settled, answers: [{ who: "me", name: "Me", you: true, answer: say(c, r), bet: Math.min(bet * (c.late ? RULE.late : 1), now.left), t: c.at }] });
  });
  // Where it stood as the 4th quarter began.
  const q4 = calls.find((c) => c.late)?.at ?? Infinity;
  const then = ledgerOf(mine.filter((x) => x.at < q4).map((x) => (x.settled <= q4 ? x : { ...x, right: null, off: false })), "me").bank;
  return { then, bank: ledgerOf(mine, "me").bank, out, right: mine.filter((x) => x.right?.includes(x.answers[0].answer)).length };
}

const seeded = (n) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const r = seeded(7);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const at = (xs, f) => [...xs].sort((a, b) => a - b)[Math.floor(f * (xs.length - 1))];
const pct = (n, of) => `${Math.round((100 * n) / of)}%`;
const each = Math.ceil(DEALS / games.length);
const head = `  ${"how they play".padEnd(34)}  mean 1 in 10   half 9 in 10   most   up  out before the 4th quarter's calls`;
const line = (name, got) => {
  const b = got.map((x) => x.bank);
  const cells = [Math.round(mean(b)), at(b, 0.1), at(b, 0.5), at(b, 0.9), Math.max(...b), pct(b.filter((x) => x > START).length, b.length), pct(got.filter((x) => x.out != null && x.out < 9).length, got.length)];
  console.log(`  ${name.padEnd(34)}${cells.map((x) => String(x).padStart(7)).join("")}`);
};
/** The same calls, every result drawn again; `off`: how much likelier the first answer truly is than it said. */
const deal = (calls, off = 0) =>
  calls.map((c) => {
    if (c.came === "off") return c;
    const [a, b] = Object.keys(c.odds);
    return { ...c, came: r() * 100 < c.odds[a] + off ? a : b };
  });
const dealt = (w, off = 0) => games.flatMap((g) => Array.from({ length: each }, () => play(deal(g, off), w, r)));

const all = games.flat();
console.log(`${games.length} games, ${all.length} calls (${(all.length / games.length).toFixed(1)} a game, ${(all.filter((c) => c.late).length / games.length).toFixed(1)} of them in the 4th quarter), ${all.filter((c) => c.came === "off").length} counted for nobody; most open at once ${Math.max(...games.map((g) => Math.max(...g.map((c) => g.filter((x) => x.at <= c.at && x.settled > c.at).length))))}`);
for (const [name, rule] of Object.entries(RULES)) {
  RULE = rule;
  console.log(`
==== ${name}

What happened, each way 40 times a game
${head}`);
  for (const w of names) line(w, games.flatMap((g) => Array.from({ length: 40 }, () => play(g, w, r))));
  console.log(`
Dealt again, ${each * games.length} nights each
${head}`);
  for (const w of names) line(w, dealt(w));
  console.log(`
Every first answer truly ${OFF} points likelier than it said
${head}`);
  for (const w of ["20 on everything, either answer", "20, always yes (or the first)"]) line(w, dealt(w, OFF));
}

const worth = (x) => x.bank * 100 + x.right;
/** How often one playing this way has the most at the end, level shared; `others`: the ways the rest play, dealt out in turn. */
const share = (way, size, others) => {
  let [won, n] = [0, 0];
  for (const g of games)
    for (let k = 0; k < each; k++) {
      const d = deal(g);
      const me = play(d, way, r);
      const rest = Array.from({ length: size - 1 }, (_, i) => play(d, others[(i + k) % others.length], r));
      if (worth(me) >= Math.max(...rest.map(worth))) won += 1 / (1 + rest.filter((x) => worth(x) === worth(me)).length);
      n++;
    }
  return pct(won, n);
};
/** How often who has the most as the 4th quarter begins isn't who has it at the end, a couch playing these ways. */
const turns = (size, ways) => {
  let [t, n] = [0, 0];
  for (const g of games)
    for (let k = 0; k < each; k++) {
      const d = deal(g);
      const all = Array.from({ length: size }, (_, i) => play(d, ways[(i + k) % ways.length], r));
      const [a, b] = [Math.max(...all.map((x) => x.then)), Math.max(...all.map(worth))];
      if (!all.some((x) => x.then === a && worth(x) === b)) t++;
      n++;
    }
  return pct(t, n);
};
/** How often someone in the bottom half as the 4th quarter begins has the most at the end. */
const rises = (size, ways) => {
  let [t, n] = [0, 0];
  for (const g of games)
    for (let k = 0; k < each; k++) {
      const d = deal(g);
      const all = Array.from({ length: size }, (_, i) => play(d, ways[(i + k) % ways.length], r)).sort((a, b) => b.then - a.then);
      if (all.indexOf([...all].sort((a, b) => worth(b) - worth(a))[0]) >= size / 2) t++;
      n++;
    }
  return pct(t, n);
};
const TAPS = ["20 on everything, either answer", "20, answering half"];
const MIX = ["20 on everything, either answer", "20, then 40 late while behind", "10 on everything", "40 on everything", "20, answering half", "20, then 40 in the 4th quarter"];
for (const [size, fair] of [[3, 33], [12, 8]])
  for (const [who, others] of [["tapping 20", TAPS], ["a mix of 10, 20 and 40", MIX]]) {
    console.log(`
Has the most at the end on a couch of ${size} (a fair share: ${fair}%), the others ${who}
  ${"".padEnd(34)}${Object.keys(RULES).map((k) => k.padStart(30)).join("")}`);
    const row = (name, f) => console.log(`  ${name.padEnd(34)}${Object.values(RULES).map((c) => ((RULE = c), f().padStart(30))).join("")}`);
    for (const w of names) row(w, () => share(w, size, others));
    row("(someone else led at the 4th)", () => turns(size, others));
    row("(first, from the bottom half then)", () => rises(size, others));
  }
