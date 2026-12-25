/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What the people who lived through a finished season's last votes earned at them, for the seasons put in before the rule had it (whoever was at the
// finale's vote and wasn't sent home by it earned what they did there): <library>/<name>/finale.json, from the dataset survivoR and the season's two
// wiki pages (scripts/survivor-season.js reads and keeps them). scripts/server/library.sh --finale <name> puts one on the site, where nobody plays it.
//
//   node scripts/finale-credits.js <name> [more names] | --all       Survivor's and Australian Survivor's library seasons
//
// Said of each person: whether anybody voted for them that night (`survived`), or nobody (`zero`); and whether they voted with who went (`with`) or not
// (`against`). Only what survivoR and one of the wikis both have; and, a night having had more than one vote, only where every vote of theirs fell the same
// way, since the site keeps one vote a person an episode (docs/SHOW-GAPS.md 5). Whoever can't be said is in `left`, with why. A council that ended in fire
// or a draw says nothing of who was with the majority: the vote sent nobody home. Results are spoilers, so the files stay out of this repo; what's printed
// is seasons and counts (--names says who).
const fs = require("fs");
const os = require("os");
const path = require("path");
const S = require("../src/lib/game/sources/survivor-season.js");
const Wiki = require("../src/lib/game/sources/wiki-survivor.js");
const { gridsIn } = require("../src/lib/game/sources/html-table.js");
const WikiTables = require("../src/lib/game/sources/survivor-wiki-tables.js");
const SurvivoR = require("../src/lib/game/sources/survivor-r.js");
const Season = require("./survivor-season.js");
const Sources = require("../src/lib/game/sources/index.js");

const DIR = process.env.LIBRARY_DIR || path.join(os.homedir(), ".gys", "library");
const uniq = (xs) => [...new Set(xs)];
const SHOW = /^(survivor|australian-survivor)-(\d+)$/;

/** Who voted for whom on the season's last night: by the dataset, council by council, and by each wiki. Names as the file has them. */
async function votesOf(file, show, n) {
  const pages = await Season.pages(n, show);
  const of = Sources.covers(Sources.SOURCES.find((x) => x.id === "survivoR"), { name: show.name });
  // (Australia's first two are nobody's data: Wikipedia's page stands in for it, and the Survivor Wiki is what it's held against, as when they were made.)
  const stood = of.before && n <= of.before;
  const tables = stood ? WikiTables.tablesFrom(pages.wikipedia, { version: of.version, season: n, vs: SurvivoR.vsOf(of, n) }) : await Season.tables();
  const s = S.byStints(S.datedBy(S.seasonOf(tables, n, file.season.episodes, of, stood ? { id: "wikipedia", silent: WikiTables.SILENT } : null), pages));
  if (!s.tables.castaways.length) return null;
  const full = new Map(s.tables.castaways.map((c) => [c.castaway_id, String(c.full_name).replace(/\s+/g, " ").trim()]));
  const called = Object.fromEntries(s.tables.castaways.map((c) => [full.get(c.castaway_id), String(c.castaway || "")]));
  const last = Math.max(...s.tables.vote_history.map((v) => Number(v.episode)));
  // Whoever's in it that night (somebody who came back for it too), whom a wiki's first name alone tells apart; by the names the site has.
  const people = uniq([...S.stillIn(s, last), ...s.tables.vote_history.filter((v) => Number(v.episode) === last).flatMap((v) => [full.get(v.castaway_id), full.get(v.vote_id)])]).filter(Boolean);
  const ours = new Set(file.cast.answer.castaways.map((c) => c.name));
  const strange = people.filter((p) => !ours.has(p));
  if (strange.length) throw new Error(`${strange.length} of its people aren't named as in the file`);
  const rows = s.tables.vote_history.filter((v) => Number(v.episode) === last);
  const councils = uniq(rows.map((v) => v.sog_id)).sort((a, b) => a - b).map((g) => {
    const r = rows.filter((v) => v.sog_id === g);
    const cast = new Map();
    for (const v of [...r].sort((a, b) => a.vote_order - b.vote_order)) if (v.vote) cast.set(full.get(v.castaway_id), [...(cast.get(full.get(v.castaway_id)) || []), full.get(v.vote_id)]);
    return { out: uniq(r.map((v) => full.get(v.voted_out_id)).filter(Boolean)), there: uniq(r.map((v) => full.get(v.castaway_id))), cast };
  });
  const was = s.nights.find((x) => x.n === last)?.was ?? [last];
  const wikis = Object.entries(pages).filter(([id]) => !stood || id !== "wikipedia").map(([id, page]) => {
    const grids = gridsIn(typeof page.parse.text === "string" ? page.parse.text : page.parse.text["*"]);
    // The vote's table is the one that has votes in it for that night.
    const cast = new Map();
    for (const grid of grids) {
      const votes = was.flatMap((w) => Wiki.votesFor(grid, w, people, called)).filter((v) => !v.jury && v.cast.size);
      if (!votes.length) continue;
      for (const v of votes) for (const [who, said] of v.cast) cast.set(who, [...(cast.get(who) || []), ...said.flatMap((t) => Wiki.namesIn(t, people, called))]);
      break;
    }
    return { id, cast };
  });
  return { last, councils, wikis };
}

/** What each person not voted out that night earned at its votes. `exits`: how each who left did. Pure. */
function creditsOf({ councils, wikis }, exits, votedOut) {
  const adds = [];
  const left = [];
  const same = (a, b) => JSON.stringify(uniq(a || []).sort()) === JSON.stringify(uniq(b || []).sort());
  const real = councils.filter((c) => c.cast.size);
  const cast = (who) => real.flatMap((c) => c.cast.get(who) || []);
  const against = (votes, who) => [...votes].filter(([, v]) => v.includes(who)).map(([k]) => k);
  for (const who of uniq(real.flatMap((c) => c.there))) {
    // Out at one of its votes, by the count or by what broke a tie there (fire, a draw): that night's vote is what they didn't live through.
    if (!exits.has(who) || votedOut(exits.get(who)) || real.some((c) => c.out.includes(who))) continue;
    const [mine, forThem] = [cast(who), uniq(real.flatMap((c) => against(c.cast, who)))];
    // Whoever voted for them, and whom they voted for, the same on one of the wikis.
    if (wikis.some((w) => same(against(w.cast, who), forThem))) adds.push({ name: who, was: forThem.length ? "survived" : "zero" });
    else left.push({ name: who, what: "votes against", why: "the sources don't agree" });
    if (!mine.length) continue;
    if (!wikis.some((w) => same(w.cast.get(who), mine))) {
      left.push({ name: who, what: "their vote", why: "the sources don't agree" });
      continue;
    }
    // The last vote they cast at each council the vote settled: a tie fire or a draw broke sent nobody home by it.
    const sides = uniq(real.filter((c) => c.out.length && c.out.every((o) => votedOut(exits.get(o)))).flatMap((c) => (c.cast.get(who) ? [c.out.includes(c.cast.get(who).at(-1)) ? "with" : "against"] : [])));
    if (sides.length === 1) adds.push({ name: who, was: sides[0] });
    else if (sides.length > 1) left.push({ name: who, what: "their vote", why: "two votes that night, one with who went and one not" });
  }
  return { adds, left };
}

async function make(name) {
  const [, slug, n] = SHOW.exec(name) || [];
  if (!slug) throw new Error(`${name}: only Survivor's and Australian Survivor's seasons`);
  const file = JSON.parse(fs.readFileSync(path.join(DIR, name, "season.json"), "utf8"));
  const show = Season.SHOWS[slug];
  const votes = await votesOf(file, show, Number(n));
  if (!votes) return { name, none: "no votes kept by the dataset" };
  // How each left, as the season's own answers have it.
  const exits = new Map();
  let won = null;
  for (const e of file.episodes) for (const r of e.readers) for (const c of (typeof r.answer === "string" ? JSON.parse(r.answer) : r.answer).castaways || []) if (c.leftTheGame === "yes" && c.exitMethod) {
    exits.set(c.name, c.exitMethod);
    if (c.exitMethod === "Sole Survivor") won = e.n;
  }
  // The last vote can be the episode before the one it's won in: nobody at it left that night another way, so nothing of theirs was lost.
  if (votes.last !== won) return { name, none: "its last vote isn't in the episode it's won in: nothing was lost" };
  const { adds, left } = creditsOf(votes, exits, (how) => /^voted out$/i.test(how || ""));
  const out = { finale: 1, name, show: slug, season: Number(n), episode: votes.last, votes: votes.councils.filter((c) => c.cast.size).length, adds, left, pages: ["https://github.com/doehm/survivoR", ...Object.values(await Season.pages(Number(n), show)).map((p) => p.parse?.title).filter(Boolean)] };
  fs.writeFileSync(path.join(DIR, name, "finale.json"), JSON.stringify(out, null, 1));
  return out;
}

if (require.main === module)
  (async () => {
    const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
    const names = process.argv.includes("--all") ? fs.readdirSync(DIR).filter((x) => SHOW.test(x) && fs.existsSync(path.join(DIR, x, "season.json"))).sort((a, b) => a.localeCompare(b, "en", { numeric: true })) : args;
    if (!names.length) throw new Error("which seasons? <name> ... or --all");
    for (const name of names) {
      try {
        const r = await make(name);
        if (r.none) console.log(`${name}: ${r.none}`);
        else {
          const by = (k) => r.adds.filter((a) => a.was === k).length;
          console.log(`${name}, Episode ${r.episode}, ${r.votes} vote${r.votes === 1 ? "" : "s"}: ${by("zero")} zero, ${by("survived")} survived, ${by("with")} with, ${by("against")} against; left out ${r.left.length}${r.left.length ? ` (${uniq(r.left.map((l) => l.why)).join("; ")})` : ""}`);
          if (process.argv.includes("--names")) {
            for (const a of r.adds) console.log(`    ${a.name}: ${a.was}`);
            for (const l of r.left) console.log(`    left out: ${l.name}, ${l.what}: ${l.why}`);
          }
        }
      } catch (e) {
        console.log(`${name}: FAILED ${e.message}`);
        process.exitCode = 1;
      }
    }
  })();

module.exports = { creditsOf };
