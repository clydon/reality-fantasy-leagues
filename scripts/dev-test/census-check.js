// Dev-only: the game-type census's standing check (census of game-census.js). Reads every surface's words a census kept and reports
// what's never right: broken values, and a kind of game's leftovers on another kind (a lineup game's "No lineup" on an Outlast, the
// moment points an Outlast doesn't score). Each rule names the kind it applies to by the page's own kind line ("Lineup · points",
// "Draft · how far yours go", "Pool · longest streak"), so it reads what the page says it is, not what a world meant it to be.
//   node scripts/dev-test/census-check.js [--census=.ui-atlas/census/games] [--json]
// Prints each finding (world, viewer, game, surface, rule, the words around it) and a count by rule; exits 1 when there's any.
// It's the cheap half of the pass: what a tab should show for its kind is judged by a person on the contact sheet (census-sheet.js).
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = path.resolve(opt("census", ".ui-atlas/census/games"));
const index = JSON.parse(fs.readFileSync(path.join(DIR, "index.json"), "utf8"));

const read = (f) => {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return null;
  }
};
// The page's kind line: the line under the title ("Lineup · points"; since piece 6 a lineup's and a pool's are in a newcomer's words, "Start 3 each episode · most points wins").
const kindOf = (txt) => (txt ?? "").split("\n").map((l) => l.trim()).find((l) => /^[A-Z][a-z]+( [a-z]+)? · /.test(l)) ?? "";

// [id, what it means, test(words, ctx) -> the matched words or null]
const RULES = [
  ["broken-value", "a value that never rendered (undefined, NaN, null, an object)", (t) => t.match(/\b(undefined|NaN)\b|\[object Object\]|(^|\s)null(\s|$)/)?.[0]],
  ["hyphen-minus", "a hyphen where a minus belongs", (t) => t.match(/(^|[\s(·])-\d+(\.\d+)?/m)?.[0]],
  ["repeated-phrase", "the same words twice in a row", (t) => t.match(/\b([A-Z][a-z]+(?: [a-z]+){1,3}) · \1\b/)?.[0]],
  ["no-lineup-leftover", "\"No lineup\" in a game that has no lineups", (t, c) => (!/^(Lineup|Start d)/.test(c.kind) && /No lineup/.test(t) ? "No lineup" : null)],
  ["lineup-words", "a lineup's words in a game that has no lineups", (t, c) => (!/^(Lineup|Start d)/.test(c.kind) && c.surface !== "castaways" ? t.match(/your lineup|Edit lineup|Starting · \d|Set your lineup/)?.[0] : null)],
  ["moment-points-on-place", "points per episode by moments on a game scored by how long they last", (t, c) => (/how far yours go|first out/.test(c.kind) ? t.match(/Pts\/ep/)?.[0] : null)],
  ["nothing-counted", "\"Nothing counted yet\" after episodes have counted", (t, c) => (c.through > 0 && /Nothing counted yet/.test(t) ? "Nothing counted yet" : null)],
  ["empty-tab", "a tab with almost nothing on it", (t, c) => (c.surface.startsWith("league:") && t.replace(c.header, "").trim().length < 60 ? `${t.trim().length} characters` : null)],
];

const findings = [];
for (const g of index) {
  const base = path.join(DIR, g.world, g.who);
  const mine = read(path.join(base, "league", `${g.game}~mine.txt`)) ?? read(path.join(base, "league", `${g.game}~${g.tabs[0]}.txt`)) ?? "";
  const kind = kindOf(mine);
  // The header (everything above the tabs) is the same on every tab: measured once, taken off before "empty-tab".
  const lines = mine.split("\n");
  const tabRow = lines.findIndex((l) => /^(My team|My pick|My picks|My answers|Draft|Final|Join|Watch)$/.test(l.trim()));
  const header = tabRow > 0 ? lines.slice(0, tabRow).join("\n") : "";
  let through = 0;
  try {
    through = JSON.parse(fs.readFileSync(path.resolve(`.ui-atlas/glance/${g.world === "world" ? "world" : `world-${g.world}`}.json`), "utf8")).marks?.find((m) => m.personId === g.who)?.through ?? 0;
  } catch {
    through = 0;
  }
  const surfaces = [...g.tabs.map((t) => [`league:${t}`, path.join(base, "league", `${g.game}~${t}.txt`)]), ["tonight", path.join(base, "tonight", `${g.game}.txt`)], ["games", path.join(base, "games", `${g.game}.txt`)]];
  for (const [surface, f] of surfaces) {
    const t = read(f);
    if (t == null) continue;
    for (const [id, what, test] of RULES) {
      const hit = test(t, { kind, surface, through, header });
      if (hit) findings.push({ world: g.world, who: g.who, game: g.game, name: g.name, kind, surface, rule: id, what, words: String(hit).trim().slice(0, 80) });
    }
  }
}
if (args.includes("--json")) console.log(JSON.stringify(findings, null, 1));
else {
  for (const x of findings) console.log(`${x.rule.padEnd(24)} ${x.world}/${x.who}/${x.game} ${x.surface.padEnd(18)} "${x.words}"  (${x.kind})`);
  const by = {};
  for (const x of findings) by[x.rule] = (by[x.rule] ?? 0) + 1;
  console.log(`\n${findings.length} findings · ${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(" · ") || "none"} · ${index.length} game views`);
}
fs.writeFileSync(path.join(DIR, "findings.json"), JSON.stringify(findings, null, 1));
process.exit(findings.length ? 1 : 0);
