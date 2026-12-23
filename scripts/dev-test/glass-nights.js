// Dev-only: what each moment of a real night pays by three rules, and what somebody gains by not playing straight (src/new/dev/guests-lab/glass.ts;
// docs/PLAN-guests.md, "What each moment pays"). No database: the seasons are .ui-atlas/hourglass/*.json (glass-seasons.js), the minutes are here.
//   node scripts/dev-test/glass-nights.js [--games=20000]
// Survivor 51's two nights are timed from r/survivor's own threads (the comments a quarter of a minute jump when something happens). The other
// three have no times anywhere: theirs are the usual order at guessed minutes, and say so.
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { sandOf, noPays, FLOOR, SAID } = jiti("../../src/new/dev/guests-lab/glass.ts");
const DIR = path.join(__dirname, "..", "..", ".ui-atlas/hourglass");
const read = (k) => JSON.parse(fs.readFileSync(path.join(DIR, `${k}.json`), "utf8"));
const games = Number((process.argv.find((a) => a.startsWith("--games=")) ?? "=20000").split("=")[1]);

/** When each was plain on the screen, in minutes. */
const NIGHTS = [
  ["Survivor 51, Episode 12", "survivor-51-12", [["Reward", 31.2], ["Immunity", 59.6], ["Voted out", 86.2]]],
  ["Survivor 51, the finale", "survivor-51-13", [["Immunity", 27], ["Voted out", 51.7], ["Immunity", 66], ["Fire-making", 111], ["Winner", 156.5]]],
  ["Traitors Australia 3, Episode 6 (minutes guessed)", "traitors-au-6", [["Murdered", 7], ["Shield", 38], ["Banished", 78]]],
  ["The Challenge 42, Episode 9 (minutes guessed)", "challenge-42-9", [["Daily", 18], ["Nominated", 33], ["Gulag", 46]]],
  ["Below Deck 13, Episode 7 (minutes guessed)", "below-deck-13-7", [["Received", 14], ["Was", 25], ["Accompanied", 41]]],
];
const table = [];
for (const [name, key, at] of NIGHTS) {
  const f = read(key);
  const tile = (l) => f.tiles.find((t) => t.label.startsWith(l));
  const nth = {};
  const marks = at.map(([l, m]) => ({ tile: tile(l).id, nth: (nth[l] = (nth[l] ?? -1) + 1), at: m, who: [] }));
  const ours = sandOf(f.tiles, marks).paid;
  // By the rulebook's own order: each glass starts when the one before it is marked, whichever that was.
  const order = f.tiles.map((t) => t.id);
  const byOrder = marks.map((m) => {
    if (m.nth) return null;
    const prev = marks.filter((x) => order.indexOf(x.tile) < order.indexOf(m.tile) && !x.nth);
    const from = prev.length ? Math.max(...prev.map((x) => x.at)) : 0;
    return m.at < from ? null : Math.max(FLOOR, Math.round(f.tiles.find((t) => t.id === m.tile).size - (m.at - from)));
  });
  marks.forEach((m, i) => {
    const t = f.tiles.find((x) => x.id === m.tile);
    table.push({ night: name, moment: t.label + (m.nth ? ", again" : ""), minute: m.at, full: t.size, "from the start": m.nth ? "no glass" : Math.max(FLOOR, Math.round(t.size - m.at)), "in order": byOrder[i] ?? "no glass", ours: ours[i].pays });
  });
  const no = f.tiles.find((t) => t.how === "yesNo");
  if (no) table.push({ night: name, moment: `${no.label}: No`, minute: f.minutes, full: no.size, "from the start": "", "in order": "", ours: noPays(no) });
}
console.table(table);

// ---- not playing straight ----
const E12 = read("survivor-51-12");
const id = (l) => E12.tiles.find((t) => t.label.startsWith(l)).id;
const REAL = [["Reward", 31.2], ["Immunity", 59.6], ["Voted out", 86.2]].map(([l, at]) => ({ tile: id(l), at, who: [] }));
const total = (marks) => sandOf(E12.tiles, marks).paid;
const worth = (marks) => Object.fromEntries(total(marks).map((p) => [p.tile, p.pays]));
const sum = (w) => Object.values(w).reduce((a, b) => a + b, 0);
const straight = worth(REAL);
const say = (what, w) => console.log(`${what.padEnd(66)} ${Object.values(w).join(" + ")} = ${sum(w)}`);
console.log(`\nEverything right on the night: what the moments pay together`);
say("Each said as it happens", straight);
say("Immunity held back to the vote", worth([REAL[0], { ...REAL[1], at: 86.1 }, REAL[2]]));
say("Everything said at once at the end", worth(REAL.map((m, i) => ({ ...m, at: 89 + i / 60 }))));
say("The same, three minutes apart, the smallest first", worth(REAL.map((m, i) => ({ ...m, at: 81 + i * 3 }))));
say("Two at once, a second apart (one challenge for both)", worth([{ ...REAL[0], at: 59.6 }, { ...REAL[1], at: 59.62 }, REAL[2]]));
say("The same, the other way round", worth([{ ...REAL[0], at: 59.62 }, { ...REAL[1], at: 59.6 }, REAL[2]]));

// A room of four, picks at random, one of them holding back what they see by ten minutes whenever nobody else is quicker: is it ever worth it?
let seed = 11;
const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);
const night = (hold, sure) => {
  let mine = 0;
  const marks = [];
  const right = REAL.map(() => next() < sure);
  REAL.forEach((m, i) => {
    // The other three each see it and say so, two times in three.
    const other = [0, 1, 2].some(() => next() < 0.66);
    const late = other ? 0 : hold;
    const cap = REAL[i + 1] ? REAL[i + 1].at - 0.1 : 89.9;
    marks.push({ ...m, at: Math.min(cap, m.at + late) });
    if (!other || !hold) mine += SAID;
  });
  total(marks).forEach((p, i) => (mine += right[i] ? p.pays : 0));
  return mine;
};
console.log("\nHolding a tap back, in a couch of four (points a night, averaged)");
for (const sure of [0.2, 0.5, 0.9]) {
  const avg = (h) => { seed = 11; let t = 0; for (let i = 0; i < games; i++) t += night(h, sure); return (t / games).toFixed(1); };
  console.log(`  right ${sure * 100}% of the time: says it at once ${avg(0)}, ten minutes late ${avg(10)}, as late as it can ${avg(60)}`);
}
