// Dev-only: a public room's phones over kept games of a sport that asks at its breaks. Each works its questions out by itself from ESPN's page, and one that another phone passed on is shown only if this
// phone's own plays could have asked it (src/play/room/questions.ts checked). Here every question of every game, the first one of whoever walks in at any moment, and everything on Ask's menu at each turn
// of it, is handed from one phone to others whose numbers aren't quite the same: a page of averages from a few minutes later, one team's that never came, neither's, and a phone that's further on.
// What's made up is refused. And what somebody's asked alone or in a room is what a couch is asked at the same play.
//
//   node scripts/dev-test/check-rooms-agree.js --league=basketball/nba [--max=40]     needs the kept games: sports-questions.js says where
// No server, no database, and nothing's asked of anybody.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const LEAGUE = arg("league", "basketball/nba");
const { read } = require("./sports-questions");
const { factsOf, inputOf } = jiti("../../src/play/facts.ts");
const { askedAt, asksOf, questionsOf, theirTurn } = jiti("../../src/lib/sports/ask-pace.ts");
const { bodyOf, checked, firstOf } = jiti("../../src/play/room/questions.ts");
const TAPES = arg("tapes", path.join(os.homedir(), ".gys", "small", "questions-sports", "tapes"));

const rng = ((x) => () => ((x = (x * 1664525 + 1013904223) >>> 0), x / 2 ** 32))(5);
const tally = {};
const said = [];
/** `want`: true where it has to be taken, false where it mustn't. */
function hold(what, kind, got, want, more = "") {
  const t = (tally[what] ??= { n: 0, wrong: 0, kinds: {} });
  t.n++;
  if (got === want || (got == null && want)) return;
  t.wrong++;
  t.kinds[kind] = (t.kinds[kind] ?? 0) + 1;
  if (said.length < Number(arg("show", "8"))) said.push(`${what}: ${kind}: ${more}`);
}

let [games, asked] = [0, 0];
for (const g of read(Number(arg("max", "40")))) {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(TAPES, LEAGUE.replace("/", "-"), `${g.id}.json.gz`))));
  // (A tape has the book's money without what ESPN wraps it in.)
  const line = raw.pickcenter?.[0];
  if (line) raw.pickcenter = [{ ...line, homeTeamOdds: { ...line.homeTeamOdds, moneyLine: line.home ?? line.homeTeamOdds?.moneyLine }, awayTeamOdds: { ...line.awayTeamOdds, moneyLine: line.away ?? line.awayTeamOdds?.moneyLine } }];
  const facts = factsOf(g.id, raw, LEAGUE);
  if (!facts) continue;
  games++;
  const keys = [...{ basketball: ["PTS", "FGA", "3PA", "3PM"], hockey: ["SOG", "G", "A"] }[LEAGUE.split("/")[0]], "GP"];
  const player = (id, off = () => 1) => ({ id, name: g.people[id].name, side: g.people[id].team, position: g.people[id].position, PYDS: 0, RYDS: 0, RECYDS: 0, makes: Object.fromEntries(keys.map((k) => [k, (g.avg[id][k] ?? 0) * off(k)])) });
  const ids = Object.keys(g.avg);
  const mine = ids.map((id) => player(id));
  const phones = {
    "the same numbers": mine,
    // A game more in them than in this phone's: near its own, and a question at the edge of being asked at all can be on one side of it here and the other there (two in a hundred may be).
    "numbers a little off": ids.map((id) => player(id, (k) => (k === "GP" ? 1 : 0.98 + rng() * 0.04))),
    "one team's page never came": mine.filter((p) => p.side === facts.sides[0].id),
    "neither page came": [],
  };
  const upTo = (n) => ({ ...facts, plays: facts.plays.slice(0, n) });
  const o = (n) => inputOf(upTo(n), upTo(n).plays, mine, []);
  const qs = questionsOf(inputOf(facts, facts.plays, mine, []));
  asked += qs.length;
  const couch = questionsOf({ league: LEAGUE, plays: g.plays, starts: null, sides: g.sides, total: g.total, homeBy: g.homeBy, edge: g.edge, projections: [], people: Object.values(g.people), injuries: [], calls: [], averages: Object.fromEntries(mine.map((p) => [p.id, p.makes])) });
  hold("the couch's own", "all", JSON.stringify(qs.map((q) => [q.id, q.kind, q.people, q.odds])) === JSON.stringify(couch.map((q) => [q.id, q.kind, q.people, q.odds])), true, `${g.id}: ${qs.length} and ${couch.length}`);
  const pass = (q, n, first, how) => {
    // (The one from before it starts is held to when it was to start till there's a play, and this has it from the play.)
    for (const [who, avg] of Object.entries(phones)) for (const on of n ? [0, 12] : [12]) hold(`${how}, by a phone with ${who}${on ? ", further on" : ""}`, q.kind, checked(bodyOf(q), first, upTo(n + on), avg, null), true, `${g.id}: ${q.text} ${JSON.stringify(q.odds)}`);
  };
  for (const q of qs) {
    const i = askedAt(q, facts.plays);
    pass(q, i + 1, false, "a break's");
    const [a, b] = Object.keys(q.odds);
    const b0 = bodyOf(q);
    hold("made up: another's words", q.kind, checked({ ...b0, text: "Anything at all?" }, false, upTo(i + 1), mine, null), false, q.text);
    hold("made up: a sure thing", q.kind, checked({ ...b0, odds: { [a]: 12, [b]: 88 } }, false, upTo(i + 1), mine, null), false, q.text);
    hold("made up: another play", q.kind, checked({ ...b0, id: facts.plays[Math.max(0, i - 7)].id }, false, upTo(i + 1), mine, null), false, q.text);
  }
  // Somebody walks in.
  for (let k = 0; k < 12; k++) {
    const n = 20 + Math.floor(rng() * (facts.plays.length - 40));
    const at = Date.parse(facts.plays[n - 1].at) + 8_000;
    const q = firstOf(upTo(n), mine, upTo(n).plays, at);
    if (q) pass(q, n, true, "the first");
  }
  // What people ask for, at each of their turns.
  const ask = asksOf(LEAGUE);
  for (const q of ask ? qs : []) {
    const i = askedAt(q, facts.plays);
    if (i < 0 || !ask.turn(o(i + 1), i, q)) continue;
    for (const m of ask.menu(o(Math.max(1, i - 30)))) {
      const t = theirTurn(o(i + 1), q, [{ id: "w", kind: m.kind, man: m.man }], qs);
      if (t) pass(t.q, i + 1, false, "one that was asked for");
    }
  }
}
let wrong = 0;
console.log(`${LEAGUE}: ${games} games, ${asked} questions`);
for (const [what, t] of Object.entries(tally)) {
  const some = /a little off/.test(what) && t.wrong * 50 <= t.n;
  if (!some) wrong += t.wrong;
  console.log(`  ${t.wrong && !some ? "WRONG" : "ok   "} ${what}: ${t.n - t.wrong} of ${t.n}${t.wrong ? ` ${JSON.stringify(t.kinds)}` : ""}`);
}
for (const s of said) console.log(`    ${s}`);
process.exit(wrong ? 1 : 0);
