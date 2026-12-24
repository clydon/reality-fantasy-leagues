// An evening's calls, asked of the routes as phones ask them: on sport-live-fixture.js's replayed game (49ers and Cardinals, a real one), one couch.
//   before    Call it (POST /api/sports/call) on the game to come: alex's makes it, riley, jordan and sam join it, riley changes hers, a side that isn't
//             playing is refused, sam takes his back and gives it again; alex and riley each on the same call's first tap at one moment make one game
//   on        after kickoff it's closed; riley makes a call on the next drive from the watch along (Make a game's), the others answer, jordan changes his,
//             somebody off the couch can't, and once the drive has begun nobody can
//   settled   the drive over: what each is told, and sam, on a clock of his own from before it ended, is told nothing; then the same as his clock passes it
//   final     the game over: who called it right, the same to everybody, and sam on his own clock still told nothing of it
// Each answer is checked as it comes, and all of them kept (--out), so two checkouts' can be laid side by side:
//
//   node scripts/dev-test/serve-routes.js --port=3045 &            (either checkout's: the routes are that one's)
//   BASE=http://localhost:3045 node scripts/dev-test/calls-evening.js --out=a.json
//   node scripts/dev-test/calls-evening.js diff a.json b.json
//
// Needs .env.local's local database, the same as the server's. Rows are the fixture's own (football/zt-live and the zt_nd people), removed after. Never
// beside another check on that couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

/** An answer without what's this evening's own: ids (people are told apart by name beside them) and times; what's kept by id is a list, in an order of
 *  its own. */
const ID = /^(#|[0-9a-f]{8}-[0-9a-f-]{27}|[a-z0-9]{24}|p_[a-z0-9]{7})$/;
const plain = (x) => {
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === "object") {
    const by = Object.entries(x).map(([k, v]) => [k, plain(v)]);
    if (by.length && by.every(([k]) => ID.test(k))) return by.map(([, v]) => v).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return Object.fromEntries(by);
  }
  if (typeof x === "string") return ID.test(x) ? "#" : /^20\d\d-\d\d-\d\dT[\d:.]+Z$/.test(x) ? "a time" : x.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "#");
  return typeof x === "number" && x > 1.7e12 ? "a time" : x;
};

if (process.argv[2] === "diff") {
  const [a, b] = process.argv.slice(3).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const paths = (x, y, at = "", got = []) => {
    if (got.length > 5 || JSON.stringify(x) === JSON.stringify(y)) return got;
    if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
    else got.push(`${at} (${JSON.stringify(x)?.slice(0, 60)} / ${JSON.stringify(y)?.slice(0, 60)})`);
    return got;
  };
  let off = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = paths(a[k], b[k]);
    if (p.length) {
      off++;
      console.log(`differs: ${k}: ${p.join(", ")}`);
    }
  }
  console.log(`${Object.keys(a).length} and ${Object.keys(b).length} answers, ${off} differ`);
  process.exit(off ? 1 : 0);
}

const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const PEOPLE = ["alex", "riley", "jordan", "sam"];

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const kept = {};
  let bad = 0;
  const ok = (good, what, why = "") => {
    if (!good) bad++;
    console.log(`${good ? "ok  " : "FAIL"} ${what}${good ? "" : `  ${why}`}`);
  };
  let as = null;
  /** One person's ask, its answer kept under what it is. */
  const ask = async (what, who, method, at, body) => {
    const from = Date.now();
    const r = await as[who].call(method, at, body);
    kept[what] = plain({ status: r.status, body: r.body });
    return { ...r, ms: Date.now() - from };
  };
  const said = (r) => `${r.status} ${JSON.stringify(r.body)?.slice(0, 200)}`;
  let w = null;
  try {
    const before = async (g) => {
      as = Object.fromEntries(await Promise.all([...PEOPLE, "casey"].map(async (p) => [p, await signIn({ user: fixture.username(p), pass: fixture.PASSWORD, headers: g.headers })])));
      const at = `/api/sports/call?couch=${g.couchId}`;
      const say = (side) => ({ league: g.league, event: g.event, team: g.home.id, side });
      const picks = (r) => (r.body?.game?.picks ?? []).map((p) => `${p.name}:${p.side === g.home.id ? "home" : "away"}`).sort().join(" ");
      // Two first taps in one moment.
      const both = await Promise.all([ask("before, alex calls it", "alex", "POST", at, say(g.home.id)), as.riley.call("POST", at, say(g.away.id))]);
      delete kept["before, alex calls it"]; // which of the two came first is chance
      ok(both.every((r) => r.status === 200) && both[0].body.game.leagueId === both[1].body.game.leagueId, "two first taps at once: one call", both.map(said).join(" | "));
      console.log(`     the first tap answered in ${Math.max(...both.map((r) => r.ms ?? 0))} ms here`);
      let r = await ask("before, jordan joins", "jordan", "POST", at, say(g.home.id));
      ok(r.status === 200 && r.body.game.picks.length === 3, "jordan joins: three picks", said(r));
      r = await ask("before, sam joins", "sam", "POST", at, say(g.away.id));
      ok(r.body?.game?.picks?.length === 4, "sam joins: four", said(r));
      const was = picks(r);
      r = await ask("before, riley changes hers", "riley", "POST", at, say(g.home.id));
      ok(r.status === 200 && picks(r) !== was && r.body.game.picks.length === 4, "riley changes hers: still four, hers the other side", `${was} -> ${picks(r)}`);
      r = await ask("before, a side that isn't playing", "alex", "POST", at, say("1"));
      ok(r.status === 400, "a side that isn't playing is refused", said(r));
      r = await ask("before, sam takes his back", "sam", "POST", at, say(null));
      ok(r.status === 200 && r.body.game?.picks.length === 3, "sam takes his back: three", said(r));
      r = await ask("before, sam again", "sam", "POST", at, say(g.away.id));
      ok(r.status === 200 && r.body.game?.picks.length === 4, "and gives it again: four", said(r));
      r = await ask("before, somebody off the couch", "casey", "POST", at, say(g.home.id));
      ok(r.status === 404 || r.status === 403, "somebody off the couch can't", said(r));
    };
    w = await live.up(pool, { into: 20, speed: 1, before });
    w.replay.pause();
    const q = `couch=${w.couchId}&league=${w.league}`;
    const calls = (what, who) => ask(what, who, "GET", `/api/sports/calls?${q}`);
    const mine = (r) => (r.body?.games ?? []).find((g) => g.event === w.event && g.kind === "call");
    const seen = await Promise.all(PEOPLE.map((p) => calls(`on, the calls as ${p} has them`, p)));
    ok(seen.every((r) => mine(r)?.picks.length === 4 && mine(r).winner === null && mine(r).begun), "on: everybody has the four picks, begun, nobody right yet", said(seen[0]));
    const { rows: [callIt] } = await pool.query("SELECT l.id, ss.id AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.id = $1", [mine(seen[0]).leagueId]);
    let r = await ask("on, a change after kickoff", "jordan", "POST", `/api/sports/call?couch=${w.couchId}`, { league: w.league, event: w.event, team: w.home.id, side: w.away.id });
    ok(r.status === 409, "on: closed at kickoff", said(r));

    // A call on the next drive, made at the moment the couch is at.
    const { sportOf } = jiti("../../src/lib/sports/index.ts");
    const { asOf } = require("./espn-replay");
    const file = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", live.SPORTS.nfl.file.replace(/^.*[\\/]/, "")), "utf8"));
    const whole = (file.header ? file : (file.summary ?? file));
    const sport = sportOf("football/nfl");
    const plays = sport.timeline(asOf(whole, w.last + 3600_000, { sport })).filter((p) => !p.final && p.at);
    const units = [...new Set(plays.filter((p) => p.unit).map((p) => p.unit))];
    const now = w.replay.at();
    const on = plays.filter((p) => p.unit && Date.parse(p.at) <= now).at(-1);
    const next = units[units.indexOf(on.unit) + 1];
    const first = Date.parse(plays.find((p) => p.unit === next).at);
    const last = Date.parse(plays.filter((p) => p.unit === next).at(-1).at);
    const make = { kind: "call", stat: "", call: "drive", ofName: w.home.short, part: { from: { kind: "next-unit", after: on.id }, to: { kind: "unit" } }, words: { label: `${w.home.short}' next drive`, in: `on the ${w.home.short}' next drive`, the: `the ${w.home.short}' next drive`, closes: "at the drive's first snap" } };
    r = await ask("on, riley makes a call", "riley", "POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, make, at: now });
    ok(r.status === 200 && !!r.body.leagueId, "riley makes a call on the next drive", said(r));
    const drive = r.body;
    const url = `/api/seasons/${drive.seasonId}/answers?league=${drive.leagueId}`;
    const join = (who) => ask(`on, ${who} joins the call`, who, "POST", `/api/couches/${w.couchId}/games/${drive.leagueId}`, { action: "join" });
    const read = (what, who) => ask(what, who, "GET", url);
    r = await read("on, riley's call as she has it", "riley");
    const question = r.body?.questions?.[0];
    const options = (question?.options ?? question?.faces ?? []).map((o) => (typeof o === "string" ? o : (o.id ?? o.key ?? o.value)));
    ok(r.status === 200 && !!question, "it asks one question", said(r));
    const choices = options.length ? options : ["td", "fg", "punt"];
    const give = (what, who, answer, at = w.replay.at()) => ask(what, who, "POST", url, { episode: drive.from, at, answers: { [question.id]: answer } });
    const inIt = {};
    for (const who of ["alex", "jordan", "sam"]) inIt[who] = (await join(who)).status;
    console.log(`     joining: ${JSON.stringify(inIt)}; the answers: ${choices.join(", ")}`);
    for (const [i, who] of ["riley", "alex", "jordan", "sam"].entries()) {
      r = await give(`on, ${who} answers`, who, choices[i % choices.length]);
      ok(r.status === 200, `${who} answers it`, said(r));
    }
    r = await give("on, jordan changes his", "jordan", choices[0]);
    ok(r.status === 200, "jordan changes his", said(r));
    r = await give("on, somebody off the couch answers", "casey", choices[0]);
    ok(r.status >= 400 && r.status < 500, "somebody off the couch can't", said(r));
    const rows = async () => (await pool.query("SELECT a.answer FROM game_answers a JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id JOIN \"user\" u ON u.id = m.user_id WHERE a.league_id = $1 ORDER BY u.username", [drive.leagueId])).rows.map((x) => x.answer);
    kept["on, what's written"] = await rows();
    ok((await rows()).length === 4, "four answers are written, one each", JSON.stringify(await rows()));

    // The three live have the score showing (a sport's is held till somebody says). Sam's clock stops here, before the drive ends.
    for (const who of ["alex", "riley", "jordan"]) ok((await as[who].call("POST", "/api/sports/shown", { league: w.league, event: w.event })).status === 200, `${who} shows the score`);
    const wall = Date.now();
    const place = (moment) => as.sam.call("POST", "/api/sports/places", { game: w.event, league: w.league, place: { wall, moment, words: "Q1 5:00", mode: "synced", running: false }, clock: { mode: "synced", at: moment, wall, running: false } });
    ok((await place(first - 30_000)).status === 200, "sam puts his clock behind");
    w.replay.set(first + 60_000);
    await new Promise((d) => setTimeout(d, 21_000)); // the server's own newest play is kept 20 seconds
    await read("begun, a look", "alex");
    r = await give("begun, alex too late", "alex", choices[1]);
    ok(r.status === 409, "once the drive has begun it's closed", said(r));

    w.replay.set(last + 5 * 60_000);
    await new Promise((d) => setTimeout(d, 21_000));
    await read("settled, a look", "alex");
    const verdict = (x) => x.body?.questions?.[0]?.verdict ?? null;
    const told = {};
    for (const who of PEOPLE) told[who] = await read(`settled, as ${who} has it`, who);
    const state = (x) => verdict(x)?.state ?? "none";
    console.log(`     told: ${PEOPLE.map((p) => `${p} ${state(told[p])}`).join(", ")}`);
    ok(["alex", "riley", "jordan"].every((p) => !["none", "waiting"].includes(state(told[p]))), "the drive over, those live are told how it went", PEOPLE.map((p) => JSON.stringify(verdict(told[p]))).join(" "));
    ok(["none", "waiting"].includes(state(told.sam)), "and sam, on his own clock from before it ended, isn't", JSON.stringify(verdict(told.sam)));
    await place(last + 4 * 60_000);
    // (As his clock passes it his own phone works it out from the plays: the server goes on saying nothing till he shows the score.)
    r = await read("settled, as sam's clock passes it", "sam");
    ok(["none", "waiting"].includes(state(r)), "and the server says nothing of it to him till he shows the score", JSON.stringify(verdict(r)));
    await place(first - 30_000);

    // The game over: the rows as the hourly job leaves them, the stand-in the same.
    w.replay.set(w.last + 20 * 60_000);
    const end = w.stateAt(w.last + 20 * 60_000);
    const score = [end.score[w.home.id] ?? 0, end.score[w.away.id] ?? 0];
    const right = score[0] > score[1] ? w.home.id : w.away.id;
    const { refreshSportsEvents } = jiti("../../src/lib/server/sports/matchup.ts");
    const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
    const { rows: seasons } = await pool.query("SELECT DISTINCT season_id FROM season_events WHERE league = $1", [w.league]);
    Object.assign(w.espn.events?.find?.((e) => e.id === w.event) ?? {}, { state: "post", score });
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    const did = await refreshSportsEvents({ providers: sportsProviders({ base: w.espn.url }), only: seasons.map((x) => x.season_id) });
    console.log(`     the hourly job: ${did.finals} finals saved, ${did.errors.length} errors${did.errors[0] ? ` (${did.errors[0]})` : ""}`);
    const { rows: [f] } = await pool.query("SELECT state, final FROM sports_events WHERE league = $1 AND event_id = $2", [w.league, w.event]);
    ok(f?.final === true, "the game's final is kept", JSON.stringify(f));
    for (const who of PEOPLE) {
      const x = await ask(`final, Call it as ${who} has it`, who, "GET", `/api/seasons/${callIt.season}/answers?league=${callIt.id}`);
      told[who] = x;
    }
    console.log(`     Call it: ${PEOPLE.map((p) => `${p} ${state(told[p])}`).join(", ")}`);
    ok(["alex", "riley", "jordan"].every((p) => !["none", "waiting"].includes(state(told[p]))), "those live are told who called it", said(told.alex));
    ok(["none", "waiting"].includes(state(told.sam)), "and sam, still on his own clock, isn't", JSON.stringify(verdict(told.sam)));
    const all = await Promise.all(PEOPLE.map((p) => calls(`final, the calls as ${p} has them`, p)));
    console.log(`     the couch's calls: winner ${all.map((x) => (mine(x)?.winner === right ? "right" : String(mine(x)?.winner))).join(", ")}`);
    for (const who of PEOPLE) await ask(`final, ${who}'s results`, who, "GET", `/api/sports/results?league=${encodeURIComponent(w.league)}`);
    for (const who of PEOPLE) await ask(`final, ${who}'s Home`, who, "GET", `/api/me/home?first=${w.couchId}`);
  } finally {
    if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify(kept));
    await live.down(pool, w).catch((e) => console.error(e));
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : `all as it should be, ${Object.keys(kept).length} answers kept`);
  process.exit(bad ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
