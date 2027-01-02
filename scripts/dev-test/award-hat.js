// Dev-only: how even Out of a hat comes out (src/lib/game/awards/hat.js) over real ceremonies, each dealt many times and each deal's night played over many times from its chances. Reads and writes nothing else.
//   the best hand, the worst    how often each wins, of 100 nights, beside what even would be
//   nothing                     how many people end a night with nothing
//   its worst                   the hand likeliest to end with nothing, and how often it does, of 100
//   the same top film           how many of you hold the one that's likeliest to win the most
//   as it was                   the winners who really won: first's points, last's, and how often two share first place
//
//   node scripts/dev-test/award-hat.js [--people=2,6,12,30] [--shows=oscars,golden] [--deals=12] [--nights=1500] [--each] [--none] [--random]
//     --none: nobody said how likely anybody is      --random: dealt with no thought for chances, to compare
//
// Needs ceremony files, one JSON each (--from=, or ~/.gys/awards): { awards: [{ id, name, big, order, nominees: [{ id, film, chance }], winners: [id] }] }. Past winners are kept outside the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const os = require("os");
const path = require("path");
const H = { ...require("../../src/lib/game/awards/hat.js"), ...require("../../src/lib/game/awards/works.js") };
/** Each award's nominees from somebody's films. */
const nomineesIn = (works, hand) => works.filter((w) => hand.includes(w.key)).flatMap((w) => w.in).reduce((o, x) => ({ ...o, [x.award]: [...(o[x.award] || []), x.nominee] }), {});

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const flag = (k) => process.argv.includes(`--${k}`);
const DIR = opt("from", path.join(os.homedir(), ".gys", "awards"));
const [DEALS, NIGHTS] = [Number(opt("deals", 12)), Number(opt("nights", 1500))];
/** Published chances are too modest about favorites: 97 of 120 won where they said 68 in 100. What's true is sharper than what's printed, by this. */
const SHARP = 1.45;
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const mean = (v) => v.reduce((t, x) => t + x, 0) / (v.length || 1);
const pc = (x) => Math.round(x * 100);

const nights = fs.readdirSync(DIR).filter((f) => f.endsWith(".json") && (!opt("shows") || opt("shows").split(",").some((s) => f.startsWith(s)))).map((f) => {
  const c = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  const awards = c.awards.filter((a) => a.onTv !== false).map((a) => ({
    key: a.id, name: a.name, kind: "person", big: a.big, order: a.order, winners: a.winners || [],
    nominees: a.nominees.map((n) => ({ key: n.id, name: n.name, for: n.film, likely: flag("none") || n.chance == null ? null : n.chance * 100 })),
    // (Nobody printed any: what's up for the most is likeliest, as the deal itself has it.)
    said: a.nominees.map((n) => n.chance ?? null),
  }));
  // (As the app has them: the one everybody waits for first. A night keeps it for last.)
  awards.sort((a, b) => Number(!!b.big) - Number(!!a.big) || (b.order ?? 0) - (a.order ?? 0));
  return { f: f.replace(".json", ""), awards };
});

/** What's true of each award: who it goes to, by chance. */
function truth(c) {
  const ups = {};
  for (const a of c.awards) for (const n of a.nominees) ups[n.for] = (ups[n.for] || 0) + 1;
  return c.awards.map((a) => {
    const p = a.nominees.map((n, i) => Math.max(0.004, a.said[i] ?? ups[n.for] / a.nominees.reduce((t, x) => t + ups[x.for], 0)) ** SHARP);
    const all = p.reduce((t, x) => t + x, 0);
    return p.map((x) => x / all);
  });
}
const wonBy = (p) => {
  let r = rnd();
  for (let i = 0; i < p.length; i++) if ((r -= p[i]) <= 0) return i;
  return p.length - 1;
};
const atRandom = (works, people, size) => Object.fromEntries(people.map((p) => [p, [...works].sort(() => rnd() - 0.5).slice(0, size).map((w) => w.key)]));

/** The night's order: as it was, or the big ones later. */
const ordered = (c) => [...c.awards].map((a, i) => ({ a, i, at: a.order ?? (a.big ? 100 : 0) + rnd() })).sort((x, y) => x.at - y.at);

function play(c, n) {
  const works = H.worksOf(c.awards);
  const people = Array.from({ length: n }, (_, i) => `p${i}`);
  const t = truth(c);
  const out = { best: [], worst: [], nothing: [], empty: [], top: [], size: 0, first: [], last: [], shared: [], big: 0, ms: [] };
  for (let d = 0; d < DEALS; d++) {
    const from = Date.now();
    const hands = flag("random") ? atRandom(works, people, H.handOf(works, n)) : H.dealOut(works, people, `${c.f}:${n}:${d}`);
    out.ms.push(Date.now() - from);
    out.size = hands.p0.length;
    const held = new Set(Object.values(hands).flat());
    out.big += works.filter((w) => w.big && !held.has(w.key)).length;
    out.top.push(people.filter((p) => hands[p].includes(works[0].key)).length);
    const order = ordered(c);
    const mine = people.map((p) => ((k) => order.map(({ a }) => new Set(k[a.key] || [])))(nomineesIn(works, hands[p])));
    const wins = people.map(() => 0);
    const score = (won) => {
      const hit = mine.map((m) => won.map((k, i) => (k.some((x) => m[i].has(x)) ? 1 : 0)));
      const pts = hit.map((h) => h.reduce((x, y) => x + y, 0));
      let lead = people.map((_, i) => i).filter((i) => pts[i] === Math.max(...pts));
      for (let i = won.length - 1; i >= 0 && lead.length > 1; i--) if (lead.some((x) => hit[x][i])) lead = lead.filter((x) => hit[x][i]);
      return { pts, lead };
    };
    let none = 0;
    const zero = people.map(() => 0);
    for (let x = 0; x < NIGHTS; x++) {
      const { pts, lead } = score(order.map(({ a, i }) => [a.nominees[wonBy(t[i])].key]));
      for (const i of lead) wins[i] += 1 / lead.length;
      pts.forEach((y, i) => y === 0 && (none++, zero[i]++));
    }
    out.best.push(Math.max(...wins) / NIGHTS);
    out.worst.push(Math.min(...wins) / NIGHTS);
    out.nothing.push(none / NIGHTS / n);
    out.empty.push(Math.max(...zero) / NIGHTS);
    if (c.awards.some((a) => a.winners.length)) {
      const real = score(order.map(({ a }) => a.winners));
      out.first.push(Math.max(...real.pts));
      out.last.push(Math.min(...real.pts));
      out.shared.push(real.lead.length > 1 ? 1 : 0);
    }
  }
  return { ...out, works: works.length };
}

for (const n of opt("people", "2,6,12,30").split(",").map(Number)) {
  const all = nights.map((c) => ({ c, r: play(c, n) }));
  const line = (who, rs) => {
    const of = (k) => mean(rs.flatMap((r) => r[k]));
    return `${who.padEnd(20)} ${String(Math.round(mean(rs.map((r) => r.size)))).padStart(2)} each   even ${pc(1 / n)}: best ${pc(of("best"))}, worst ${pc(of("worst"))}   nothing ${pc(of("nothing"))}   its worst ${pc(of("empty"))}   the top film: ${of("top").toFixed(1)}   as it was: ${of("first").toFixed(1)} to ${of("last").toFixed(1)}, shared ${pc(of("shared"))}   big left out ${rs.reduce((t, r) => t + r.big, 0)}   ${Math.round(of("ms"))} ms`;
  };
  console.log(`\n${n} people`);
  if (flag("each")) for (const { c, r } of all) console.log("  " + line(c.f, [r]));
  for (const s of [...new Set(nights.map((c) => c.f.replace(/-\d+$/, "")))]) console.log("  " + line(s, all.filter((x) => x.c.f.startsWith(s)).map((x) => x.r)));
  console.log("  " + line("all of them", all.map((x) => x.r)));
}
