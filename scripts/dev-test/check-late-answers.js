// Dev-only check of an answer tapped in time and sent late (docs/PLAN-lost-signal.md, "In time, for five minutes"; src/lib/sports/late.ts; migration
// 0508), through the real routes in this process, with no server up (in-process.js), and of somebody trying to cheat with it:
//   show   new-fixture.js's couch with Episode 6 on air: riley answers a call of alex's. Sent again with its first answer lost, it's in once; three
//          minutes after it closed with nothing heard from her, it counts and says it came late; the same with a tablet still on, tapped after it
//          had closed, or six minutes after, it doesn't; the ninth of a night doesn't; and with a changed answer
//   game   sport-live-fixture.js's replay of an NFL game: the same on a call the app asks, live, and with a phone that says it's behind; and a call
//          a person made (BACKLOG 726), which a phone that's had the game live since can't answer on its word
//   words  a line typed on a show's night and in a game's room, sent again and twice at once: one line, one push, at the moment it was said
//
//   node scripts/dev-test/check-late-answers.js [--only=show,game,words]
//
// Time goes by in what the server remembers (watch_sessions, reaches.ts, here.ts), never by waiting. Local database only (.env.local's); zt rows
// only, removed after. Needs migration 0508 (npm run migrate).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { app } = require("./in-process");

const ONLY = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const PASS = "zt-pass-12345";
const MIN = 60_000;
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)})` : ""}`);
  if (!ok) failed++;
};
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });

async function show(srv) {
  const fixture = require("./new-fixture");
  const { ensureSeasonRulebook } = require("../../db/rulebooks.js");
  const fx = await fixture.up(pool);
  const base = `/api/seasons/${fx.seasonId}/watch/6`;
  const q = `?couch=${fx.couchId}`;
  const riley = fx.users.riley;
  try {
    await ensureSeasonRulebook(pool, fx.seasonId);
    // On air for 45 minutes.
    await pool.query("UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1", [fx.seasonId]);
    const as = { alex: await srv.signIn("zt_nd_alex", PASS), riley: await srv.signIn("zt_nd_riley", PASS) };
    let made = 0;
    /** A call of alex's, open from 10:00 on, for two minutes and up: { id, closes, answers }. */
    const call = async () => {
      const at = 10 * MIN + made++ * 1000;
      const r = await as.alex("POST", `${base}/calls${q}`, { offer: "own", at, span: 2, question: `Does it rain, number ${made}?`, mode: "live" });
      if (r.status !== 200) throw new Error(`making a call: ${r.status} ${r.text}`);
      await pool.query("UPDATE show_calls SET created_at = now() - interval '1 minute', span_ms = 120000 WHERE id = $1", [r.json.id]);
      const { rows } = await pool.query("SELECT made_at_ms, span_ms, ask FROM show_calls WHERE id = $1", [r.json.id]);
      return { id: r.json.id, closes: rows[0].made_at_ms + rows[0].span_ms, options: rows[0].ask.options };
    };
    /** Riley's clock ran past `closes` `ago` ms back, and a phone of hers was last heard from `heard` ms after that. */
    const closed = (closes, ago, heard) =>
      pool.query(
        `WITH s AS (INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since, updated_at) VALUES ($1, 6, $2, $3, 'live', $4::int - 60000, now() - make_interval(secs => ($5::float8 + 60000) / 1000), now())
                     ON CONFLICT (started_by, season_id, episode, (COALESCE(couch_id, '00000000-0000-0000-0000-000000000000'::uuid))) WHERE NOT together DO UPDATE SET clock_ms = EXCLUDED.clock_ms, running_since = EXCLUDED.running_since RETURNING id)
         INSERT INTO watch_session_people (session_id, user_id, seen_at) SELECT id, $3, now() - make_interval(secs => ($5::float8 - $6::float8) / 1000) FROM s
         ON CONFLICT (session_id, user_id) DO UPDATE SET seen_at = EXCLUDED.seen_at, left_at = NULL`,
        [fx.seasonId, fx.couchId, riley, closes, ago, heard]
      );
    const say = (c, answer, tappedAgo, at = c.closes - 5_000) => as.riley("POST", `${base}/calls/${c.id}${q}`, { answer, at, tapped: Date.now() - tappedAgo });
    const kept = async (c) => (await pool.query("SELECT answer, late_at IS NOT NULL AS late, taken_back_at IS NOT NULL AS back FROM show_call_answers WHERE call_id = $1 AND user_id = $2", [c.id, riley])).rows[0] ?? null;

    let c = await call();
    const [yes, no] = c.options;
    await closed(c.closes, -20_000, -21_000);
    let r = await say(c, yes, 0);
    check(r.status === 200 && (await kept(c))?.late === false, "show: answered while it's open: in time", r.text);
    await closed(c.closes, 3 * MIN, 2 * MIN);
    r = await say(c, yes, 3 * MIN + 5_000);
    check(r.status === 200 && (await kept(c)).late === false, "show: the same tap again three minutes on, its first answer lost: a yes, and not late", r.text);
    r = await say(c, no, 3 * MIN + 5_000);
    check(r.status === 409 && (await kept(c)).answer === yes, "show: ...but another answer from a phone that's been heard from since is a no", r.text);

    c = await call();
    await closed(c.closes, 3 * MIN, -MIN);
    r = await say(c, yes, 3 * MIN + 5_000);
    let k = await kept(c);
    check(r.status === 200 && k?.answer === yes && k.late, "show: tapped in time, nothing heard from her as it closed, sent three minutes after: it counts, and it's late", r.text);
    r = await as.alex("GET", `${base}/calls${q}&at=${30 * MIN}`);
    check(r.json.calls.find((v) => v.id === c.id)?.called?.some((a) => a.answer === yes && a.late === true), "show: ...and the couch's card can say it came in late", r.text);

    c = await call();
    await closed(c.closes, 3 * MIN, 2 * MIN);
    r = await say(c, yes, 3 * MIN + 5_000);
    check(r.status === 409 && /closed by then/.test(r.json.error) && !(await kept(c)), "show: a tablet of hers was still on as it closed: no", r.text);
    await closed(c.closes, 3 * MIN, -MIN);
    r = await say(c, yes, 2 * MIN);
    check(r.status === 409 && !(await kept(c)), "show: tapped a minute after it closed: no, wherever she says her clock was", r.text);
    r = await say(c, yes, -60 * MIN);
    check(r.status === 409 && !(await kept(c)), "show: a phone that says it was tapped in an hour's time: no", r.text);
    await closed(c.closes, 6 * MIN, -MIN);
    r = await say(c, yes, 6 * MIN + 5_000);
    check(r.status === 409 && /Too long ago/.test(r.json.error), "show: six minutes after: too long ago", r.text);

    for (let i = 0; i < 7; i++) {
      c = await call();
      await closed(c.closes, 2 * MIN, -MIN);
      r = await say(c, yes, 2 * MIN + 5_000);
      if (r.status !== 200) break;
    }
    check(r.status === 200, "show: eight in a night", r.text);
    c = await call();
    await closed(c.closes, 2 * MIN, -MIN);
    r = await say(c, yes, 2 * MIN + 5_000);
    check(r.status === 409, "show: the ninth doesn't", r.text);

    // Somebody with no page open at all, asking the route by hand once it's known: whatever moment they say, it's decided.
    c = await call();
    await as.alex("POST", `${base}/calls/${c.id}${q}`, { said: yes, at: c.closes + 5_000 });
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1 AND started_by = $2", [fx.seasonId, riley]);
    r = await say(c, yes, 0);
    check(r.status === 409 && !(await kept(c)), "show: no page of hers was ever open on it, and it's been said what happened: no, by hand", r.text);

    // What happened, and a result scored: they say when, and win nothing, so whenever they come is fine; twice is once.
    c = await call();
    await closed(c.closes, 20 * MIN, -MIN);
    const what = { said: yes, at: c.closes + 5_000, tapped: Date.now() - 20 * MIN };
    const twice = [await as.riley("POST", `${base}/calls/${c.id}${q}`, what), await as.riley("POST", `${base}/calls/${c.id}${q}`, what)];
    check(twice.every((x) => x.status === 200), "show: what happened, twenty minutes late and twice: in, once", twice.map((x) => x.text).join(" "));
  } finally {
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [fx.seasonId]);
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [fx.seasonId]);
    await fixture.down(pool);
  }
}

async function words(srv) {
  const fixture = require("./new-fixture");
  const { phone, unphone } = require("./in-process");
  const fx = await fixture.up(pool);
  try {
    await pool.query("UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1", [fx.seasonId]);
    const riley = await srv.signIn("zt_nd_riley", PASS);
    const lines = async (text) => (await pool.query("SELECT id, at_ms, sports_moment FROM chat_messages WHERE user_id = $1 AND text = $2", [fx.users.riley, text])).rows;
    const night = `/api/seasons/${fx.seasonId}/watch/6?couch=${fx.couchId}`;
    let body = { kind: "text", text: "ZT said in a tunnel", at: 20 * MIN, tapped: Date.now() - 5 * MIN, key: crypto.randomUUID() };
    const one = await riley("POST", night, body);
    const two = await riley("POST", night, body);
    let l = await lines(body.text);
    check(one.status === 200 && two.status === 200 && l.length === 1 && l[0].at_ms === 20 * MIN, "words: a show's line sent again: one line, at its own moment", `${one.text} ${two.text} ${l.length}`);
    check(JSON.stringify(one.json) === JSON.stringify(two.json), "words: ...and the second try hears of the first's", `${one.text} ${two.text}`);
    body = { ...body, text: "ZT said twice at once", key: crypto.randomUUID() };
    const both = await Promise.all([riley("POST", night, body), riley("POST", night, body), riley("POST", night, body)]);
    l = await lines(body.text);
    check(both.every((r) => r.status === 200 && r.json.reaction.id === l[0].id) && l.length === 1, "words: three at once: one line", both.map((r) => r.text).join(" "));
    check((await riley("POST", night, { ...body, text: "ZT no key", key: undefined })).status === 200 && (await riley("POST", night, { ...body, text: "ZT bad key", key: "x' OR 1=1" })).status === 200, "words: a page with no key, or a made-up one, says it as ever");

    await phone(pool, fx.users.alex, "alex");
    const room = `/api/sports/league/chat?${new URLSearchParams({ league: "football/nfl", couch: fx.couchId })}`;
    await pool.query("INSERT INTO league_follows (user_id, league) VALUES ($1, 'football/nfl') ON CONFLICT DO NOTHING", [fx.users.alex]);
    await pool.query("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1 AND user_id = $2", [fx.couchId, fx.users.alex]);
    const before = srv.pushes.length;
    const tapped = Date.now() - 4 * MIN;
    body = { text: "ZT touchdown in a tunnel", event: "401999001", eventAt: new Date(Date.now() - 60 * MIN).toISOString(), eventName: "ZT at ZT", tapped, key: crypto.randomUUID() };
    const said = [await riley("POST", room, body), await riley("POST", room, body)];
    await srv.settled(1500);
    l = await lines(body.text);
    const told = srv.pushes.slice(before).filter((p) => /^NFL/.test(p.title));
    check(said.every((r) => r.status === 200) && l.length === 1, "words: a game's line sent again: one line", said.map((r) => r.text).join(" "));
    check(Number(l[0]?.sports_moment) === Math.round(tapped), "words: ...where the game was as it was said, not as it got here", l[0]);
    check(told.length === 1, "words: ...and one push", told);
    await riley("POST", room, { ...body, text: "ZT said just now", tapped: Date.now() - 500, key: crypto.randomUUID() });
    check((await lines("ZT said just now"))[0]?.sports_moment == null, "words: one said with a signal has no moment of its own, as ever");
    await pool.query("INSERT INTO sent_lines (user_id, key, line, at) VALUES ($1, gen_random_uuid(), gen_random_uuid(), now() - interval '3 days')", [fx.users.riley]);
    await riley("POST", night, { ...body, kind: "text", at: 20 * MIN, text: "ZT sweep", key: crypto.randomUUID() });
    check((await pool.query("SELECT count(*)::int AS n FROM sent_lines WHERE at < now() - interval '2 days'")).rows[0].n === 0, "words: keys go after two days");
  } finally {
    await unphone(pool);
    await pool.query("DELETE FROM league_follows WHERE user_id = $1", [fx.users.alex]);
    await pool.query("DELETE FROM chat_messages WHERE couch_id = $1", [fx.couchId]);
    await fixture.down(pool);
  }
}

async function game(srv) {
  const live = require("./sport-live-fixture");
  const fixture = require("./new-fixture");
  const path = require("path");
  const fs = require("fs");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
  const { sportOf, windowOpenedAt } = jiti("../../src/lib/sports/index.ts");
  const GAME = "nfl-401872958.json";
  const signedIn = async ({ user, pass, headers }) => {
    const f = await srv.signIn(user, pass);
    return { call: async (m, u, b) => ((r) => ({ status: r.status, body: r.json }))(await f(m, u, b, headers)) };
  };
  const w = await live.up(pool, { signedIn, into: 20, speed: 1, seasons: ["slate"], game: GAME });
  w.replay.pause();
  try {
    const signed = async (who) => {
      const f = await srv.signIn(fixture.username(who), fixture.PASSWORD);
      return (m, u, b) => f(m, u, b, w.headers);
    };
    const [alex, riley] = [await signed("alex"), await signed("riley")];
    const me = (await pool.query('SELECT id FROM "user" WHERE username = $1', [fixture.username("alex")])).rows[0].id;
    const s = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", GAME), "utf8"));
    const sport = sportOf("football/nfl");
    const plays = sport.timeline(s).filter((x) => !x.final);
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const plan = promptsOf({ league: w.league, plays, sides, total: s.pickcenter?.[0]?.overUnder ?? null, homeBy: null, projections: [], people: Object.values(sport.readBox(s).people), injuries: [], calls: [] });
    const opensAt = (x) => windowOpenedAt(plays, x.make.part);
    const url = `/api/sports/midgame?couch=${w.couchId}`;
    const v = (x) => Object.keys(x.make.odds ?? x.odds);
    const say = (who, x, answer, tappedAgo, o = {}) => who("POST", url, { league: w.league, event: w.event, play: x.id, at: x.at, make: x.make, answer, bet: 20, moment: x.at + 9000, live: true, tapped: Date.now() - tappedAgo, ...o });
    const kept = async (x) => (await pool.query("SELECT a.answer, a.bet, a.late_at IS NOT NULL AS late FROM midgame_call_answers a JOIN midgame_calls c ON c.id = a.call_id WHERE c.couch_id = $1 AND c.play = $2 AND a.user_id = $3", [w.couchId, x.id, me])).rows[0] ?? null;
    /** The game as it stood at `at`, and nothing the server's read of it kept. */
    const to = (at) => {
      w.replay.set(at);
      srv.load("src/lib/server/sports/live-proxy.ts").forgetLive();
      srv.load("src/lib/server/sports/live-lines.ts").forgetLiveLines();
    };
    /** The play that shuts `x` reached the server `ago` ms back, and alex's phone had the game live `heard` ms after that (null: never since). */
    const shut = async (x, ago, heard) => {
      to(opensAt(x) + 25_000);
      (globalThis.gysReaches ??= new Map()).set(w.event, [{ at: Date.now() - ago - 20 * MIN, to: x.at }, { at: Date.now() - ago, to: opensAt(x) + 25_000 }]);
      (globalThis.gysToldLive ??= new Map()).set(`${me}|${w.event}`, heard == null ? Date.now() - ago - 30_000 : Date.now() - ago + heard);
    };
    const calls = plan.filter((x) => opensAt(x) != null);
    let [x] = calls;
    const [yes, no] = v(x);

    to(x.at + 9_000);
    let r = await say(alex, x, yes, 0);
    check(r.status === 200 && (await kept(x))?.late === false, "game: answered at the break: in time", r.text);
    await shut(x, 3 * MIN, 60_000);
    r = await say(alex, x, yes, 3 * MIN + 5_000);
    check(r.status === 200 && (await kept(x)).late === false, "game: the same tap again after it's shut, its first answer lost: a yes, and not late", r.text);
    r = await say(alex, x, no, 3 * MIN + 5_000, { moment: x.at + 9500 });
    check(r.status === 409 && (await kept(x)).answer === yes, "game: another answer from a phone that's had it live since: no", r.text);

    x = calls[1];
    await shut(x, 3 * MIN, null);
    r = await say(alex, x, v(x)[0], 3 * MIN + 5_000);
    let k = await kept(x);
    check(r.status === 200 && k?.late && k.bet === 20, "game: tapped in time, off the line as it shut, three minutes after: it counts with its 20, and it's late", r.text);
    check(r.json.call?.answers?.find((a) => a.you)?.late === true, "game: ...and it says so", r.text);

    x = calls[2];
    await shut(x, 3 * MIN, 60_000);
    r = await say(alex, x, v(x)[0], 3 * MIN + 5_000);
    check(r.status === 409 && !(await kept(x)), "game: a laptop of theirs had it live as it shut: no", r.text);
    r = await say(alex, x, v(x)[0], 3 * MIN + 5_000, { live: false });
    check(r.status === 409 && !(await kept(x)), "game: ...nor by saying it was behind", r.text);
    await shut(x, 3 * MIN, null);
    r = await say(alex, x, v(x)[0], 2 * MIN);
    check(r.status === 409 && !(await kept(x)), "game: tapped a minute after it shut: no", r.text);
    await shut(x, 6 * MIN, null);
    r = await say(alex, x, v(x)[0], 6 * MIN + 5_000);
    check(r.status === 409 && /Too long ago/.test(r.json.error), "game: six minutes after: too long ago", r.text);
    r = await say(riley, x, v(x)[0], 0, { live: undefined, tapped: undefined });
    check(r.status === 200, "game: riley, 20 minutes behind and never told: theirs to answer, as ever", r.text);
    // A phone whose clock is wrong says a wrong moment, live: the call's shut by the server's.
    x = calls[3];
    await shut(x, 10_000, null);
    r = await say(alex, x, v(x)[0], 12_000, { moment: opensAt(x) + 3_000 });
    check(r.status === 200, "game: live, its moment reckoned past a play nobody had yet: in time", r.text);

    // A person's call, on the next drive's own window: made by riley, answered by alex.
    x = calls.find((y) => y.at > calls[3].at + 5 * MIN) ?? calls[4];
    to(x.at + 9_000);
    const home = sides[1];
    const start = await riley("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: home.id, games: [w.event], only: true, make: { ...x.make, odds: undefined } });
    if (start.status !== 200) check(false, "game: a person's call is made", start.text);
    else {
      const id = start.json.leagueId;
      const answer = (o) => alex("POST", `/api/seasons/${start.json.seasonId}/answers?league=${id}`, { episode: start.json.from, answers: { call: v(x)[0] }, ...o });
      const said = async () => (await pool.query("SELECT count(*)::int AS n FROM game_answers g JOIN league_memberships m ON m.league_id = g.league_id AND m.player_id = g.player_id WHERE g.league_id = $1 AND m.user_id = $2", [id, me])).rows[0].n;
      const join = await alex("POST", `/api/couches/${w.couchId}/games/${id}`, { action: "join" });
      const again = await alex("POST", `/api/couches/${w.couchId}/games/${id}`, { action: "join" });
      check(join.status === 200 && again.status === 409 && /already in it/i.test(again.json.error), "person's: joined twice, the second says already in it", `${join.text} ${again.text}`);
      await shut(x, 3 * MIN, 60_000);
      r = await answer({ at: x.at + 9_000 });
      check(r.status === 409 && !(await said()), "person's: had live since, on the word of a phone that says it's behind: no (BACKLOG 726)", r.text);
      r = await answer({ live: true, tapped: Date.now() - 3 * MIN - 5_000 });
      check(r.status === 409 && !(await said()), "person's: ...nor live", r.text);
      await shut(x, 6 * MIN, null);
      r = await answer({ live: true, tapped: Date.now() - 6 * MIN - 5_000 });
      check(r.status === 409 && /Too long ago/.test(r.json.error), "person's: six minutes after: too long ago", r.text);
      await shut(x, 3 * MIN, null);
      r = await answer({ live: true, tapped: Date.now() - 3 * MIN - 5_000 });
      check(r.status === 200 && (await said()) === 1, "person's: tapped in time, off the line as it shut: it counts", r.text);
      await shut(x, 3 * MIN, 60_000);
      r = await answer({ live: true, tapped: Date.now() - 3 * MIN - 5_000 });
      check(r.status === 200, "person's: the same again, its first answer lost: a yes", r.text);
    }
  } finally {
    // (its own replay goes with it)
    await live.down(pool, w);
  }
}

(async () => {
  const srv = app({ whole: true });
  try {
    if (want("show")) await show(srv);
    if (want("words")) await words(srv);
    if (want("game")) await game(srv);
  } finally {
    await srv.settled(3000);
    await srv.close();
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "all ok");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
