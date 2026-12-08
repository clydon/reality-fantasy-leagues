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
//   node scripts/dev-test/explain-words.js                       a coverage table: every show and sports game, what derives, what doesn't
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

const n = (x) => (typeof x === "number" ? x : null);
const lives = (x) => `${num(x).replace(/^./, (c) => c.toUpperCase())} ${x === 1 ? "life" : "lives"}`;
const num = (x) => ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][x] ?? String(x);

/** The beats: one stretch of the game from its spec's parts. `part` is the episode word ("episode", a sport's "week" or "game"). */
function beats(spec, kind, part) {
  if (!spec) return [];
  const get = spec.get || {}, count = spec.count || {}, score = spec.score || {}, rank = spec.rank || {};
  const asks = Array.isArray(spec.ask) ? spec.ask : [];
  const out = [];
  // At the start, once.
  if (get.by === "draft") {
    const each = n(get.each);
    if (get.order === "draw") out.push({ when: "start", pic: "dealt", n: each, words: "Dealt at random" });
    else if (get.order === "auction") out.push({ when: "start", pic: "bid", n: each, words: `Bid for ${each}` });
    else if (get.budget && get.budget.trade) out.push({ when: "start", pic: "buy", n: each, words: `Buy ${each}` });
    else if (get.budget) out.push({ when: "start", pic: "buy", n: each, words: `Buy ${each}` });
    else if (get.own === "exclusive") out.push({ when: "start", pic: "snake", n: each, words: `Draft ${each}` });
    else out.push({ when: "start", pic: "draft", n: each, words: `Draft ${each}` });
  }
  if (get.by === "squares") out.push({ when: "start", pic: "grid", n: n(get.grid), words: "Take squares" });
  const once = asks.filter((q) => q.asked !== "each");
  const each = asks.filter((q) => q.asked === "each");
  // A call's drawing: its kind of answer (an over/under's line, yes or no, a face), so the beat draws the question it asks.
  const callOf = (q) => (q ? { answer: q.answer || null, line: n(q.line), points: n(q.points) } : {});
  if (once.length && !each.length) out.push({ when: "start", pic: "ask", n: once.length, ...callOf(once.length === 1 ? once[0] : null), words: once.length === 1 ? "One call" : `${num(once.length)} calls`.replace(/^./, (c) => c.toUpperCase()) });
  if (Array.isArray(spec.stages) && spec.stages.length) out.push({ when: "start", pic: "stages", n: spec.stages.length, words: `${spec.stages.length} stages` });
  // Each episode: your move.
  if (get.budget && get.budget.trade) out.push({ when: "each", pic: "trade", words: "Buy and sell" });
  else if (n(count.start)) out.push({ when: "each", pic: "lineup", n: count.start, of: n(get.each), words: `Start ${count.start}` });
  else if (n(count.best)) out.push({ when: "each", pic: "rest", words: "Nothing to set" });
  else if (count.all) out.push({ when: "each", pic: "rest", words: "Just watch" });
  if (get.by === "pick") out.push({ when: "each", pic: "pick", n: n(get.each) || 1, words: score.means === "staysIn" ? "Pick who stays" : `Pick ${get.each || 1}` });
  if (get.by === "card") out.push({ when: "each", pic: "card", words: "A new card" });
  if (each.length) {
    const q = each[0];
    if (each.length === 1 && q.answer === "confidence") out.push({ when: "each", pic: "rank", words: "Rank them all" });
    else out.push({ when: "each", pic: "ask", n: each.length, ...callOf(each.length === 1 ? q : null), words: each.length === 1 ? "One call" : `${num(each.length)} calls`.replace(/^./, (c) => c.toUpperCase()), ask: q.ask });
  }
  // A game of calls the couch writes (no asks in its spec): your calls each episode.
  if (score.by === "answers" && !asks.length) out.push({ when: "each", pic: "ask", words: "Your calls" });
  if (!out.some((b) => b.when === "each") && out.some((b) => b.when === "start")) out.push({ when: "each", pic: "rest", words: "Just watch" });
  // As you watch: what scores.
  if (score.by === "moments") out.push({ when: "watch", pic: "moments", words: "They score" });
  else if (score.by === "stats") out.push({ when: "watch", pic: "stats", words: "Their stats score" });
  else if (score.by === "place") out.push({ when: "watch", pic: "place", words: score.reverse ? "Out first scores" : "+1 a boot" });
  else if (score.by === "survive") out.push({ when: "watch", pic: n(score.lives) ? "lives" : "streak", n: n(score.lives), words: n(score.lives) ? lives(score.lives) : "Streak +1" });
  else if (score.by === "answers") out.push({ when: "watch", pic: n(score.lives) ? "lives" : "right", n: n(score.lives), words: n(score.lives) ? `${lives(score.lives)}, shared` : "Right: points" });
  else if (score.by === "lines") out.push({ when: "watch", pic: "tick", words: "Tick it off" });
  else if (score.by === "squares") out.push({ when: "watch", pic: "quarters", n: Array.isArray(score.pays) ? score.pays.length : null, words: "Digits pay" });
  // To win.
  const win = rank.race ? { pic: "race", n: rank.race.to, words: `First to ${rank.race.to}` }
    : rank.by === "matchups" ? { pic: "h2h", words: rank.playoffs ? "Win weeks, playoffs" : "Win weeks" }
    : rank.by === "coop" ? { pic: "coop", words: "All win or lose" }
    : rank.by === "worth" ? { pic: "worth", words: "Most worth" }
    : rank.by === "standing" && Array.isArray(rank.cut) ? { pic: "cut", words: "Lowest is out" }
    : rank.by === "standing" ? { pic: "standing", words: "Last one in" }
    : score.by === "lines" ? { pic: "most", words: "Most lines" }
    : score.by === "survive" ? { pic: "most", words: "Longest streak" }
    : { pic: "most", words: "Most points" };
  out.push({ when: "win", ...win });
  return out.map((b) => ({ ...b, words: b.words.replace(/episode/g, part) }));
}

/** The engine's rules, placed by when they happen. */
const ODD = /^(Scoring starts|With an odd|An episode where|An? \w+ where|Join after|A life waits|An episode's matchups wait|Predictions:|In the finale|If the season ends|A change of format|The new stage)/i;
const START = /^(Draft|Snake-draft|Keep|Everyone is dealt|Everyone has|Bid|Every \w+ has a price|Roles are dealt|Secret roles|The draft|Answer .* before it starts|No draft, no team\. Answer .* before it starts|Who wins\?|Who makes|.*before it starts)/i;
const WIN = /(wins\b|wins the game|win\b|standings|playoffs|Most points|Longest streak|Last one standing|lose the last life|best seed|the final\b)/i;
function placed(rules) {
  const at = { start: [], each: [], win: [], odd: [] };
  for (const r0 of rules || []) {
    const r = r0.replace(/^[^:]{1,24}: (?=[A-Z])/, (m) => (/^(Draft|New draft|Stage \d)/.test(m) ? m : m)); // a stage's rules keep their stage name
    if (ODD.test(r)) at.odd.push(r0);
    else if (START.test(r)) at.start.push(r0);
    else if (WIN.test(r) && !/^Before each|^Each \w+ you play/.test(r)) at.win.push(r0);
    else at.each.push(r0);
  }
  return at;
}

/** "Like X, plus Y": the game with the same engine title and the fewest parts, when this one adds parts to it. */
function likeOf(row, rows) {
  if (!row.short) return null;
  const parts = (r) => r.short.line.split(" · ").filter((p) => !/^From /.test(p));
  const mine = parts(row);
  // A sheet of questions is only like another with the same questions ("Predictions" is every sheet's title).
  const asks = (r) => (Array.isArray(r.spec && r.spec.ask) ? r.spec.ask.map((q) => q.id).sort().join() : "");
  const kin = rows.filter((r) => r !== row && r.short && r.short.title === row.short.title && r.state === "plays" && asks(r) === asks(row));
  let best = null;
  for (const k of kin) {
    const theirs = parts(k);
    if (theirs.length >= mine.length || !theirs.every((p) => mine.includes(p))) continue;
    if (!best || theirs.length < parts(best).length) best = k;
  }
  if (!best) return null;
  const plus = mine.filter((p) => !parts(best).includes(p));
  return { like: best.name, plus: plus.join(" · ") };
}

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
    return { id: b.id, cat: b.cat, name: b.name, plain: b.plain, about: b.about, effort: b.effort, len: b.len, state, why: b.coming ? `Coming: ${b.coming}` : b.needs ? `Needs ${b.needs}` : v.why || null, short: chk && chk.short, sentence: chk && chk.sentence, rules: chk && chk.rules, spec };
  });
  return { pg, part: "episode", rows };
}

function main() {
  const { rows, part } = rowsFor();
  const out = rows.map((r) => {
    const kind = r.spec ? C.kindOf(r.spec) : null;
    const g = beats(r.spec, kind, part);
    const read = placed(r.rules);
    const span = r.short ? (r.short.line.split(" · ").find((p) => /^From /.test(p)) || null) : null;
    return { id: r.id, cat: r.cat, name: r.name, state: r.state, why: r.why, kind, plain: r.plain, about: r.about, effort: r.effort, len: r.len, span, like: likeOf(r, rows), sentence: r.sentence, glance: g, read };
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
    const ok = x.state !== "plays" || (has.each && has.win && (x.read.each.length || x.read.start.length));
    if (ok && x.state === "plays") full++;
    console.log(`${ok ? "ok  " : "GAP "} ${x.state.padEnd(7)} ${x.id.padEnd(16)} ${x.glance.map((b) => `${b.when}:${b.words}`).join(" | ").padEnd(78)} read ${x.read.start.length}/${x.read.each.length}/${x.read.win.length}/${x.read.odd.length}${x.like ? `  like ${x.like.like} + ${x.like.plus}` : ""}`);
  }
  console.log(`\n${full} of ${out.filter((x) => x.state === "plays").length} playable games derive a glance and a read; ${out.filter((x) => x.state !== "plays").length} dashed (coming / needs / off) say why.`);
}

if (require.main === module) main();
module.exports = { beats, placed, likeOf };
