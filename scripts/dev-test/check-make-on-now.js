// Dev-only: Make a game on the game on now, through the real route (POST /api/sports/start { game: "make" }), on the seasons a couch
// can play that game on. 2026-12-03 (production): the live view's game button, Call it, Start it said "The season's over: a game here
// starts with the next game" in the second quarter. The couch played the game on three seasons (the game added as a season of its
// own, the league's slate, the home team's season); the start took the first by id, the one-game one, which counted as over once its
// game began. This check makes each kind of game the sheet offers mid-game and says which season it landed on.
//
//   node scripts/dev-test/check-make-on-now.js [--shape=team|all] [--into=70] [--keep]
//
// --shape=team: sport-live-fixture's world as it is (a Pick'em on the home team's season, one game long on the stand-in league).
// --shape=all (the default): production's 2026-12-03 couch, the game also added as its own season and the league's slate, each with
// a game on it. Every start is undone after (the route's Undo), so nothing it makes stays. Prints PASS/FAIL lines.
// Needs the dev server (BASE, e.g. BASE=http://localhost:3013) on this checkout and the local database. Shares new-fixture's couch:
// never run beside another check on it.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SHAPE = arg("shape", "all");
const INTO = Number(arg("into", "70"));
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-make-on-now runs against a local database only");

let fails = 0;
const say = (ok, what, more = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${more ? `  (${more})` : ""}`);
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const w = await live.up(pool, { into: INTO, seasons: SHAPE === "all" ? ["matchup", "slate"] : [] });
  try {
    const MG = jiti("../../src/lib/sports/make-game.ts");
    const alex = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    const st = w.stateAt(w.replay.at());
    const last = st.last;
    say(!!last && last.period >= 1, "the game is on", last ? `Q${last.period} ${last.clock ?? ""}, ${last.text.slice(0, 50)}` : "no play yet");
    const { rows: statuses } = await pool.query(
      "SELECT DISTINCT ss.id, ss.status, ss.name FROM season_events e JOIN show_seasons ss ON ss.id = e.season_id WHERE e.league = $1",
      [w.league]
    );
    for (const s of statuses) console.log(`      season ${s.name}: ${s.status}`);
    const at = { status: "in", period: last.period, half: null, left: 0.5, lastPlay: last.id, moment: Date.now(), between: false };
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short }));
    const calls = MG.callChoices(w.league, at, sides, st.score);
    const { choices, def } = MG.partChoices(w.league, at);
    const part = choices.find((c) => c.id === def) ?? choices[0];
    const nextPeriod = choices.find((c) => /^p\d/.test(c.id)) ?? part;
    const words = (c) => ({ label: c.label, in: c.in, the: c.the, closes: c.closes });
    const asks = [
      ...calls.map((k) => [`a call: ${k.title}`, { kind: "call", stat: "", call: k.id, part: k.part, words: k.words }]),
      [`a touchdown pool, ${part.label}`, { kind: "pool", stat: "td", count: 1, how: "pick", part: part.part, words: words(part) }],
      [`points over/under, ${nextPeriod.label}`, { kind: "ou", stat: "score", line: 10.5, of: null, ofName: null, part: nextPeriod.part, words: words(nextPeriod) }],
      [`who wins ${nextPeriod.the}`, { kind: "winner", stat: "score", part: nextPeriod.part, words: words(nextPeriod) }],
    ];
    const where = (id) => (id === w.seasonId ? "the home team's season" : id === w.others.matchup?.seasonId ? "the game's own season" : id === w.others.slate?.seasonId ? "the league's slate" : `another season ${id}`);
    for (const [what, make] of asks) {
      const r = await alex.call("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, make });
      say(r.status === 200, `make ${what}`, r.status === 200 ? `on ${where(r.body.seasonId)}, "${r.body.name}"` : `${r.status} ${r.body?.error ?? JSON.stringify(r.body).slice(0, 160)}`);
      if (r.status !== 200) continue;
      say(r.body.seasonId !== w.others.slate?.seasonId, `  not on the slate's week (a week of games)`);
      if (SHAPE === "all") say(r.body.seasonId === w.seasonId, `  on the home team's season, not the game's own one-game season`);
      const u = await alex.call("POST", `/api/seasons/${r.body.seasonId}/start?couch=${w.couchId}`, { undo: r.body.leagueId });
      say(u.status === 200, `  undone`, u.status === 200 ? "" : `${u.status} ${JSON.stringify(u.body).slice(0, 120)}`);
    }
  } finally {
    if (!args.includes("--keep")) await live.down(pool, w);
    await pool.end();
  }
  console.log(fails ? `\n${fails} FAIL` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
