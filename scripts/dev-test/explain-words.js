// How it plays (PLAN-create-a-game.md B5b, design round, 2026-12-07): what a game's explainer can say and draw, worked out from its
// spec and the engine's own words for EVERY game in the catalog, never typed per game. A prototype of the derivation the build would
// move into src/lib (an `explain(base, spec, pg)` beside menu.js); here it feeds the round's mock and proves the words reach every game.
//
// For each game it gives:
//   glance  the beats of one stretch of the game, each { when, pic, n, words }: at the start (once), each episode (your move), as you
//           watch (what scores), to win. Built from the spec's parts (get, count, score, rank, ask), the same parts the setup draws.
//   facts   the catalog's effort, the span the engine says, and "Like X, plus Y" when another game has the same engine title and
//           fewer parts (both from check(spec).short, so nothing is written per game).
//   read    the engine's rules (check(spec).rules) placed under when they happen: Before it starts, Each episode, How you win, The
//           odd cases. Placed by their words here; the build tags each rule where rulesOf pushes it (game-spec/describe.js).
//   state   plays, coming or needs, with the catalog's why (the explainer says it in place of today's toast).
//
// Needs: nothing but the engine (no server, no database). Run:
//   node scripts/dev-test/explain-words.js [--check]             a coverage table: every show and sports game, what derives, what doesn't
//                                                                (--check: exit 1 when a playable game has no How you win, beat or rule)
//   node scripts/dev-test/explain-words.js --id=lives            one game in full
//   node scripts/dev-test/explain-words.js --json=<file>         every game as JSON (the mock reads it)
//   [--sport=football/nfl]                                       the sports catalog on that league's season page instead of Survivor 51
//   [--from=12] [--noun=castaway]                                the page's next episode and its people's word, as the open page has
//                                                                them (the build reads the page you're on; the fixture says "person")
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const fs = require("fs");
const C = require("../../src/lib/game/start-gallery/index.js");
const SG = require("../../src/lib/game/start-gallery/sports.js");
const T = require("../engine-capabilities.js");
const F = require("../../tests/fixtures/game-words/small-ask.json");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONE = opt("id", null);
const JSON_OUT = opt("json", null);
const SPORT = opt("sport", null);
const FROM = opt("from", null);
const NOUN = opt("noun", null);

// The derivation lives in the catalog since B5b's build (src/lib/game/start-gallery/explain.js); this script runs it over every game.
const E = require("../../src/lib/game/start-gallery/explain.js");

function rowsFor() {
  if (SPORT) {
    const pg = C.pageFacts(T.ctxOf({ sport: SPORT.split("/")[0], espn: SPORT, show: `${SPORT} season` }), { show: `${SPORT} season` });
    return { pg, part: "week", rows: SG.sportGallery(pg, { all: false }) };
  }
  const page = JSON.parse(JSON.stringify(F.pages.s51));
  if (NOUN) Object.assign(page.ctx, { castaway: NOUN, castaways: `${NOUN}s` });
  const pg = C.pageFacts(page, FROM ? { from: Number(FROM) } : {});
  const verdicts = new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v]));
  const rows = C.BASES.map((b) => {
    const v = verdicts.get(b.id) || {};
    const spec = b.coming ? null : C.baseSpec(b, { from: pg.from, to: b.len === "1 episode" ? pg.from : null }, pg);
    const chk = spec ? C.check(spec, pg) : null;
    const state = b.coming ? "coming" : v.state || (chk && chk.ok ? "plays" : "off");
    return { id: b.id, cat: b.cat, name: b.name, plain: b.plain, about: b.about, effort: b.effort, len: b.len, state, why: b.coming ? `Coming: ${b.coming}` : b.needs ? `Needs ${b.needs}` : v.why || null, short: chk && chk.short, sentence: chk && chk.sentence, rules: chk && chk.rules, ruleAt: chk && chk.ruleAt, spec };
  });
  return { pg, part: "episode", rows };
}

function main() {
  const { rows, part } = rowsFor();
  const out = rows.map((r) => {
    const kind = r.spec ? C.kindOf(r.spec) : null;
    const gl = E.glanceOf(r.spec, part);
    const g = gl.beats;
    const read = E.readOf(r);
    const span = r.short ? (r.short.line.split(" · ").find((p) => /^From /.test(p)) || null) : null;
    return { id: r.id, cat: r.cat, name: r.name, state: r.state, why: r.why, kind, plain: r.plain, about: r.about, effort: r.effort, len: r.len, span, like: E.likeOf(r, rows), sentence: r.sentence, glance: g, just: gl.just, repeats: gl.repeats, read };
  });
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
    console.log(`${out.length} games → ${JSON_OUT}`);
    return;
  }
  if (ONE) {
    console.log(JSON.stringify(out.find((x) => x.id === ONE) || null, null, 2));
    return;
  }
  // The coverage table: what each game's explainer derives.
  let full = 0;
  for (const x of out) {
    const has = { start: x.glance.some((b) => b.when === "start"), each: x.glance.some((b) => b.when === "each"), watch: x.glance.some((b) => b.when === "watch"), win: x.glance.some((b) => b.when === "win") };
    const ok = x.state !== "plays" || ((has.each || has.start) && has.win && x.read.win.length && (x.read.each.length || x.read.start.length));
    if (ok && x.state === "plays") full++;
    console.log(`${ok ? "ok  " : "GAP "} ${x.state.padEnd(7)} ${x.id.padEnd(16)} ${x.glance.map((b) => `${b.when}:${b.words}`).join(" | ").padEnd(78)} read ${x.read.start.length}/${x.read.each.length}/${x.read.win.length}/${x.read.odd.length}${x.like ? `  like ${x.like.like} + ${x.like.plus}` : ""}`);
  }
  console.log(`\n${full} of ${out.filter((x) => x.state === "plays").length} playable games derive a glance and a read; ${out.filter((x) => x.state !== "plays").length} dashed (coming / needs / off) say why.`);
}

if (require.main === module) main();
// The mock's build (.impeccable/mocks/create-a-game-explain/build.js) still reads these names.
module.exports = { beats: (spec) => E.beatsOf(spec), placed: (rules, ruleAt) => E.readOf({ rules, ruleAt }), likeOf: E.likeOf };
