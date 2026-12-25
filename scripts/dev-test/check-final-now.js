/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: a final kept and told as it's seen (BACKLOG 963; src/lib/server/sports/finals-now.ts), on a recorded game played as if it's on (sport-live-fixture.js)
// and a real database, with no server and no browser:
//   1  over, then taken back before the second look: nothing kept, nobody told
//   2  over for good: its counts kept and whoever sees the score told, once, though three phones saw it end at the same moment
//   3  somebody holding scores isn't told; somebody behind on their own clock has theirs in the bell from their own end, and no push
//   4  the hourly job after it: tells whoever was holding ("is over", never how), and nobody a second time
//   5  the hourly job there first: this finds it kept, and tells nobody
//
//   node scripts/dev-test/check-final-now.js [--keep]
// Needs this checkout's own local database (.env.local); new-fixture.js's couch is made on it and taken away after. No push leaves the machine (in-process.js).
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const { app: here, phone, unphone } = require("./in-process");
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more ? `  (${String(typeof more === "string" ? more : JSON.stringify(more)).replace(/\s+/g, " ").slice(0, 260)})` : ""}`));

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const app = here({ whole: true });
  const signedIn = async ({ user, pass, headers }) => {
    const call = await app.signIn(user, pass);
    return { call: async (method, at, body) => ((r) => ({ status: r.status, body: r.json }))(await call(method, at, body, headers)) };
  };
  let w = null;
  try {
    // Everybody in alex's Pick'em before it starts: alex and sam see scores, riley holds them, jordan is 20 minutes behind on a clock of his own.
    const people = ["alex", "riley", "jordan", "sam"];
    const before = async (g) => {
      for (const who of people.slice(1)) {
        const me = await signedIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: g.headers });
        const j = await me.call("POST", `/api/couches/${g.couchId}/games/${g.leagueId}`, { action: "join" });
        if (j.status >= 400) console.log(`   (${who} joining: ${j.status} ${JSON.stringify(j.body).slice(0, 160)})`);
      }
    };
    w = await live.up(pool, { signedIn, into: 95, before });
    const { sportsProviders } = app.load("src/lib/server/sports/index.ts");
    const { handsOf, settleFinal } = app.load("src/lib/server/sports/finals-now.ts");
    const { refreshSportsEvents } = app.load("src/lib/server/sports/matchup.ts");
    const providers = sportsProviders({ base: w.espn.url });
    const ids = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt_nd_%'`)).rows.map((r) => [r.username.replace("zt_nd_", ""), r.id]));
    // Each with a pick.
    const seats = (await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [w.leagueId])).rows;
    const [q] = (await pool.query("SELECT COALESCE(settings->'game'->'ask', settings->'questions')->0->>'id' AS id, (settings->>'startEpisode')::int AS ep FROM leagues WHERE id = $1", [w.leagueId])).rows;
    for (const [i, s] of seats.entries())
      await pool.query(`INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 0, 0) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer`, [w.leagueId, s.player_id, q.id, q.ep ?? 1, JSON.stringify(i % 2 ? w.home.id : w.away.id), s.user_id]);
    for (const [who, hides] of [["alex", false], ["riley", true], ["jordan", false], ["sam", false]]) await pool.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = $2", [ids[who], hides]);
    const behind = 20 * 60_000;
    await pool.query("DELETE FROM sports_places WHERE user_id = $1", [ids.jordan]);
    await pool.query(
      `INSERT INTO sports_places (user_id, league, game_id, place, clock, updated_at) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, now())`,
      [ids.jordan, w.league, w.event, JSON.stringify({ wall: Date.now(), moment: w.replay.at() - behind, words: "Q4 9:00", mode: "synced", running: true }), JSON.stringify({ mode: "synced", at: w.replay.at() - behind, wall: Date.now(), running: true })]
    );
    const told = async () => (await pool.query(`SELECT u.username, n.title, n.body, n.safe FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE n.type = 'finalScores' AND n.season_id = $1 ORDER BY n.created_at`, [w.seasonId])).rows.map((r) => ({ ...r, who: r.username.replace("zt_nd_", "") }));
    const kept = async () => (await pool.query("SELECT final, lines IS NOT NULL AS lines FROM sports_events WHERE league = $1 AND event_id = $2", [w.league, w.event])).rows[0];
    const forget = () => pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%' OR key LIKE 'espn:%zt-live%'");
    /** The stand-in's word for the game, its summary's and its day's scores'. */
    const say = async (over) => {
      w.replay.set(over ? w.last + 10 * 60_000 : w.first + 170 * 60_000);
      const ev = w.espn.world?.events?.[0] ?? w.espn.events?.[0];
      if (ev) Object.assign(ev, over ? { state: "post", score: [w.stateAt(Infinity).score[w.home.id] ?? 0, w.stateAt(Infinity).score[w.away.id] ?? 0] } : { state: "in" });
      await forget();
    };
    // Each a phone that takes pushes, caught here (in-process.js).
    for (const who of people) await phone(pool, ids[who], who);
    const pushed = (who) => app.pushes.filter((p) => p.endpoint.endsWith(`/${who}`) && /49ers|Cardinals/.test(`${p.title} ${p.body}`));
    /** Its two minutes gone by at once; `then`: what has happened by the second look. */
    const hands = (then = async () => {}) => ({ ...handsOf(providers), wait: async () => then(), quiet: async () => {} });

    // 1. Taken back.
    await say(true);
    ok((await settleFinal(w.league, w.event, hands(() => say(false)))) === "left" && !(await kept()).final && !(await told()).length, "over, and taken back by the second look: nothing kept, nobody told", { kept: await kept() });

    // 2 and 3. Over for good, seen by three at once.
    await say(true);
    app.pushes.length = 0;
    const said = await Promise.all([1, 2, 3].map(() => settleFinal(w.league, w.event, hands())));
    let t = await told();
    ok(said.filter((x) => x === "kept").length === 1 && (await kept()).lines, "over for good, seen by three at once: kept once, its counts with it", said);
    ok(["alex", "sam"].every((who) => t.filter((n) => n.who === who).length === 1), "whoever sees the score is told, once", t.map((n) => `${n.who}: ${n.title}`));
    ok(!t.some((n) => n.who === "riley"), "somebody holding scores isn't, yet");
    ok(t.filter((n) => n.who === "jordan").length === 1 && t.find((n) => n.who === "jordan").safe?.wait, "somebody 20 minutes behind: in the bell, waiting for their own end", t.find((n) => n.who === "jordan")?.safe);
    await app.settled();
    ok(pushed("alex").length === 1 && pushed("sam").length === 1 && !pushed("riley").length && !pushed("jordan").length, "a push for each who sees the score, none for the one holding or the one behind", people.map((who) => `${who} ${pushed(who).length}`));

    // 4. The hourly job after it.
    await refreshSportsEvents({ providers, only: [w.seasonId] });
    t = await told();
    ok(people.every((who) => t.filter((n) => n.who === who).length === 1), "the hourly job after it: everybody told, nobody twice", t.map((n) => n.who));
    await app.settled();
    ok(pushed("alex").length === 1 && pushed("riley").length === 1 && /is over/.test(pushed("riley")[0].title) && !/won|lost|right|wrong/.test(`${pushed("riley")[0].title} ${pushed("riley")[0].body}`), "one push still for who'd been told; the holder's says it's over and nothing more", pushed("riley").map((p) => `${p.title} | ${p.body}`));
    ok(/is over/.test(t.find((n) => n.who === "riley")?.safe?.title ?? ""), "and whoever was holding hears that it's over, never how", t.find((n) => n.who === "riley")?.safe);

    // 5. The job first.
    await pool.query("DELETE FROM notifications WHERE season_id = $1 AND type = 'finalScores'", [w.seasonId]);
    ok((await settleFinal(w.league, w.event, hands())) === "nothing here" && !(await told()).length, "a final the job has kept already is left alone");
  } finally {
    await unphone(pool);
    if (!process.argv.includes("--keep")) await live.down(pool, w).catch((e) => console.error(e.message));
    await app.close?.();
    await pool.end();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
