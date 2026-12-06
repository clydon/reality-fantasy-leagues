// Builds the blind bank (tests/fixtures/game-words/blind-bank.json, docs/PLAN-describe-anything.md D1) from the writers' drafts:
// checks every row against the gallery's catalog (a real base or change, a known voice, alsoCouldBe only real ids and never the row's
// own), gives each a stable id, and holds out a quarter (one of each base's four voices, rotating by the base's place in the
// catalog; every fourth request of the changes) for measuring only. Rows that fail the checks are printed and left out.
//
//   node scripts/dev-test/blind-bank-build.js <draft.json> [<draft.json> ...] [--out=tests/fixtures/game-words/blind-bank.json]
//   node scripts/dev-test/blind-bank-build.js --sports <draft.json> ... [--out=tests/fixtures/game-words/sports-blind-bank.json]
// --sports builds the sports check's bank (2026-12-06, the big 4's games): rows keyed with the sports catalog's games
// (src/lib/game/start-gallery/sports.js), each on a sport's page ({ sport, espn, show, kind, playoffs }), ids sb-<game>-<voice>.
//
// A draft is a JSON array of { base, voice, page, words, alsoCouldBe, note } (a base's description) or { change, voice: new|edit,
// base | current, page, words, alsoCouldBe, note } (a change's request). Re-running with the same drafts writes the same bank.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the writer spike */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const SG = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "sports.js"));

const args = process.argv.slice(2);
const SPORTS = args.includes("--sports");
const OUT = (args.find((a) => a.startsWith("--out=")) || `--out=${path.join(ROOT, "tests", "fixtures", "game-words", SPORTS ? "sports-blind-bank.json" : "blind-bank.json")}`).slice(6);
const drafts = args.filter((a) => !a.startsWith("--"));
if (!drafts.length) {
  console.error("usage: blind-bank-build.js <draft.json> [...] [--out=...]");
  process.exit(2);
}

const CATALOG = SPORTS ? SG.SPORT_BASES : C.BASES;
const BASES = new Map(CATALOG.map((b, i) => [b.id, i]));
const CHANGES = new Set(C.CHANGES.map((c) => c.id));
const VOICES = ["plain", "casual", "vague", "blind"];
const problems = [];
const rows = [];
const changes = [];
const seen = new Set();

for (const file of drafts) {
  const list = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const r of list) {
    const words = typeof r.words === "string" ? r.words.trim() : "";
    const where = `${path.basename(file)}: ${r.base || r.change} ${r.voice}`;
    if (!words) {
      problems.push(`${where}: no words`);
      continue;
    }
    if (seen.has(words.toLowerCase())) {
      problems.push(`${where}: the same words as another row`);
      continue;
    }
    seen.add(words.toLowerCase());
    const page = r.page && (r.page.show || r.page.sport) ? r.page : { show: "Survivor", season: 51, rulebook: "survivor" };
    if (r.change) {
      if (!CHANGES.has(r.change)) problems.push(`${where}: no change "${r.change}"`);
      else if (!["new", "edit"].includes(r.voice)) problems.push(`${where}: voice "${r.voice}"`);
      else {
        const also = (r.alsoCouldBe || []).filter((x) => CHANGES.has(x) && x !== r.change);
        const on = r.voice === "edit" ? r.current : r.base;
        if (on && !BASES.has(on)) problems.push(`${where}: no base "${on}"`);
        else changes.push({ change: r.change, voice: r.voice, ...(r.voice === "edit" ? { current: on || "fantasy" } : { base: on || null }), page, words, alsoCouldBe: also, note: r.note || "" });
      }
      continue;
    }
    if (!BASES.has(r.base)) problems.push(`${where}: no base "${r.base}"`);
    else if (!VOICES.includes(r.voice)) problems.push(`${where}: voice "${r.voice}"`);
    else {
      const bad = (r.alsoCouldBe || []).filter((x) => !BASES.has(x) || x === r.base);
      if (bad.length) problems.push(`${where}: alsoCouldBe drops ${bad.join(", ")}`);
      rows.push({ base: r.base, voice: r.voice, page, words, alsoCouldBe: (r.alsoCouldBe || []).filter((x) => BASES.has(x) && x !== r.base).slice(0, 3), note: r.note || "" });
    }
  }
}

// Stable order and ids: the catalog's order, then the voices'; a base's second row in one voice gets -2.
rows.sort((a, b) => BASES.get(a.base) - BASES.get(b.base) || VOICES.indexOf(a.voice) - VOICES.indexOf(b.voice));
const ids = new Map();
for (const r of rows) {
  const k = `${r.base}-${r.voice}`;
  ids.set(k, (ids.get(k) || 0) + 1);
  r.id = `${SPORTS ? "sb" : "bb"}-${k}${ids.get(k) > 1 ? `-${ids.get(k)}` : ""}`;
  // One of each base's four voices held out, rotating with the base's place in the catalog.
  r.held = VOICES.indexOf(r.voice) === BASES.get(r.base) % 4 && ids.get(k) === 1;
}
const changeOrder = new Map(C.CHANGES.map((c, i) => [c.id, i]));
changes.sort((a, b) => changeOrder.get(a.change) - changeOrder.get(b.change) || (a.voice === b.voice ? 0 : a.voice === "new" ? -1 : 1));
changes.forEach((r, i) => {
  r.id = `bc-${r.change}-${r.voice}${changes.slice(0, i).some((x) => x.change === r.change && x.voice === r.voice) ? `-${i}` : ""}`;
  r.held = i % 4 === 3;
});

// A vague or blind row that says the game's own name or one of its aka phrases leaks the answer to a word matcher: reported (kept,
// since people do sometimes say them) so the bank's numbers can be read with it in mind.
const leaks = rows.filter((r) => {
  if (r.voice !== "vague" && r.voice !== "blind") return false;
  const b = CATALOG.find((x) => x.id === r.base);
  const w = r.words.toLowerCase();
  return [b.name, ...(b.aka || [])].some((n) => n && n.length > 3 && w.includes(n.toLowerCase()));
});

// The sports bank covers the big 4's games, not every sport's: a game no row of it names isn't missing.
const missing = SPORTS ? [] : C.BASES.filter((b) => !rows.some((r) => r.base === b.id)).map((b) => b.id);
const missingChanges = SPORTS ? [] : C.CHANGES.filter((c) => !changes.some((r) => r.change === c.id)).map((c) => c.id);
const bank = {
  about: SPORTS
    ? "The sports blind bank (docs/PLAN-describe-anything.md, the sports check, 2026-12-06): game descriptions written as fans who don't know the app would type them, four voices for every game the big 4 (NFL, NBA, MLB, NHL) offer, each on a sport's page and keyed by hand. 'held' rows are for measuring only: never tune a prompt, a guard or a model on them. Built by scripts/dev-test/blind-bank-build.js --sports; scored by scripts/dev-test/describe-bank.js --bank=<this>."
    : "The blind bank (docs/PLAN-describe-anything.md D1): game descriptions written as people who don't know the app would type them, four voices for every gallery base and requests for every change, each keyed by hand. 'held' rows are for measuring only: never tune a prompt, a guard or a model on them. Built by scripts/dev-test/blind-bank-build.js; scored by scripts/dev-test/describe-bank.js.",
  voices: { plain: "how it plays, in their own words", casual: "short and sloppy, as texted", vague: "the gist, almost no mechanics", blind: "rambling, other apps' words, maybe a wrong term" },
  rows,
  changes,
};
fs.writeFileSync(OUT, JSON.stringify(bank, null, 1) + "\n");
console.log(`${rows.length} base rows (${rows.filter((r) => r.held).length} held out), ${changes.length} change requests (${changes.filter((r) => r.held).length} held out) -> ${path.relative(ROOT, OUT)}`);
if (leaks.length) console.log(`vague or blind rows that say their game's own name: ${leaks.length} (${leaks.map((r) => r.id).join(", ")})`);
if (missing.length) console.log(`bases with no row: ${missing.join(", ")}`);
if (missingChanges.length) console.log(`changes with no request: ${missingChanges.join(", ")}`);
if (problems.length) console.log(`\n${problems.length} problems:\n  ${problems.join("\n  ")}`);
