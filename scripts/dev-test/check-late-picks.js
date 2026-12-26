// Dev-only check of a pick tapped before it closed, with no signal, and sent late (the user, 2026-12-25; src/lib/server/late-pick.ts; migration
// late_moves), through the real routes in this process with no server up (in-process.js), and of somebody trying to cheat with it. On
// new-fixture.js's couch, Episode 6 having started a moment ago (its games
// locking at airtime): riley's lineup, their pool pick, and an answer on a sheet of alex's.
//   counts      three minutes after the start, tapped before it, nothing heard since: in, and one of the night's eight
//   again       the same sent again because its answer was lost: in once, and not a second late one
//   doesn't     tapped after the start; six minutes after it; a phone heard from in between; one that says no time; the ninth of a night; another
//               person's lineup set by whoever runs the game
//   the clock   (late-clock.ts) the phone's clock set back at the tap; still back as it's sent; a phone the server had never seen, or one that doesn't
//               say; its own page having seen the clock go back: none counts
//
//   node scripts/dev-test/check-late-picks.js
//
// Time goes by in when the episode aired and in what the server remembers (heard.ts), never by waiting. Local database only (.env.local's); zt rows
// only, removed after. Needs the migrations (npm run migrate).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const srv = require("./in-process").app({ whole: true });
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const MIN = 60_000;
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)})` : ""}`);
  if (!ok) failed++;
};
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });

(async () => {
  const fx = await fixture.up(pool);
  const heard = srv.load("src/lib/server/heard.ts");
  const clocks = srv.load("src/lib/server/phone-clock.ts");
  /** Somebody's phone, its clock right, seen by the server an hour ago; `back`: how far it's set back now. */
  const PHONE = "zt-phone-0001";
  const seenAnHourAgo = (userId) => clocks.phoneSeen(userId, `${PHONE}.${Date.now() - 60 * MIN}`, Date.now() - 60 * MIN);
  const phoneSays = (back = 0, phone = PHONE) => ({ "x-gys-phone": `${phone}.${Date.now() - back}` });
  /** What the page says of a tap `ago` ms back. */
  const tap = (ago, o = {}) => ({ tapped: Date.now() - ago, wall: Date.now() - ago - (o.back ?? 0), ...(o.moved ? { moved: true } : {}) });
  try {
    await ensureSeasonRulebook(pool, fx.seasonId);
    /** Episode 6 started about `ago` ms back: on the minute, as a show's start is kept, so up to a minute more. `early()`: how long ago twenty
     *  seconds before that start was. */
    let start = 0;
    const began = async (ago) => {
      start = Math.floor((Date.now() - ago) / MIN) * MIN;
      await pool.query("UPDATE show_seasons SET premiere_date = (to_timestamp($2) AT TIME ZONE air_tz)::date - 35, air_time = (to_timestamp($2) AT TIME ZONE air_tz)::time WHERE id = $1", [fx.seasonId, start / 1000]);
    };
    const early = () => Date.now() - start + 20_000;
    // Games that lock at airtime (Backstage's strict pace): any other show's game is open to somebody till they've watched it anyway.
    const strict = (league) => pool.query("UPDATE leagues SET state = jsonb_set(state::jsonb, '{settings,lockAtAir}', 'true') WHERE id = $1", [league]);
    await strict(fx.leagues.lineup);
    await strict(fx.leagues.pool);
    /** Signed in on their phone: its clock said with every request, as the app does. */
    const onPhone = async (who) => {
      const go = await srv.signIn(`zt_nd_${who}`, fixture.PASSWORD);
      await seenAnHourAgo(fx.users[who]);
      return (method, url, body, headers) => go(method, url, body, headers ?? phoneSays());
    };
    const riley = await onPhone("riley");
    const alex = await onPhone("alex");
    const stateOf = async (league) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [league])).rows[0].state;
    const seatOf = async (league, who) => (await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [league, fx.users[who]])).rows[0].player_id;
    const lates = async (who) => (await pool.query("SELECT count(*)::int AS n FROM late_moves WHERE user_id = $1", [fx.users[who]])).rows[0].n;

    // ---- a lineup ----
    const L = fx.leagues.lineup;
    const me = await seatOf(L, "riley");
    const s0 = await stateOf(L);
    const six = s0.episodes.find((e) => e.number === 6) ?? (await (async () => { await riley("GET", `/api/seasons/${fx.seasonId}/games?couch=${fx.couchId}`); return (await stateOf(L)).episodes.find((e) => e.number === 6); })());
    const team = s0.castaways.filter((c) => (c.ownerIds ?? []).includes(me) && c.status === "active").map((c) => c.id);
    const url = `/api/leagues/${L}/episodes/${six.id}/lineups/${encodeURIComponent(me)}`;
    const set = (ids, tappedAgo, as = riley) => as("PUT", url, { castawayIds: ids, ...(tappedAgo === null ? {} : tap(tappedAgo)) });
    const kept = async () => (await stateOf(L)).episodes.find((e) => e.number === 6).lineups?.[me] ?? null;
    const [a, b] = [team.slice(0, 2), team.slice(1, 3)];
    await began(3 * MIN);
    let r = await set(a, null);
    check(r.status === 400 && /started/.test(r.json.error), "a lineup set three minutes after the start by a page that says no time: no", r.text);
    r = await set(a, early());
    check(r.status === 200 && JSON.stringify(await kept()) === JSON.stringify(a), "tapped before it started, nothing heard since, in three minutes after: it counts", r.text);
    check((await lates("riley")) === 1, "...and it's one of the night's eight");
    r = await set(a, early());
    check(r.status === 200 && (await lates("riley")) === 1, "the same again, its answer lost on the way: in already, and not a second late one", r.text);
    r = await set(b, 2 * MIN);
    check(r.status === 400 && /too late/.test(r.json.error) && JSON.stringify(await kept()) === JSON.stringify(a), "tapped a minute after it started: no, said plainly, and the one before stands", r.text);
    r = await set(b, -60 * MIN);
    check(r.status === 400 && JSON.stringify(await kept()) === JSON.stringify(a), "a phone that says it was tapped in an hour's time: no", r.text);
    // The phone's clock (late-clock.ts), each tapped after the start and said to be before it.
    const lie = async (what, said, headers) => {
      heard.forgetHeard(fx.users.riley);
      const x = await riley("PUT", url, { castawayIds: b, ...said }, headers);
      check(x.status === 400 && JSON.stringify(await kept()) === JSON.stringify(a), what, x.text);
      // Seen as it was again.
      await pool.query("UPDATE phone_clocks SET off_ms = 0, since = now() - interval '1 hour' WHERE user_id = $1", [fx.users.riley]);
    };
    await lie("its clock set back five minutes for the tap, and right again: the two times part, so no", { tapped: start - 20_000, wall: start - 20_000 - 5 * MIN });
    await lie("its page saw the clock go back: no", tap(early(), { moved: true }));
    await lie("a phone the server had never seen: no", tap(early()), phoneSays(0, "zt-phone-0002"));
    await lie("a page that doesn't say its phone: no", tap(early()), {});
    await lie("its clock still five minutes back as it's sent: no", { tapped: start - 20_000, wall: start - 20_000 }, phoneSays(5 * MIN));
    await seenAnHourAgo(fx.users.riley);
    heard.heardFrom(fx.users.riley, Date.now() - 100_000);
    r = await set(b, early());
    check(r.status === 400 && JSON.stringify(await kept()) === JSON.stringify(a), "heard from a minute and a half ago, on any phone: they'd a signal, so no", r.text);
    r = await alex("PUT", url, { castawayIds: b, ...tap(early()) });
    check(r.status === 400, "whoever runs the game, setting somebody else's late: no", r.text);

    // ---- a pool's pick ----
    const P = fx.leagues.pool;
    const jordan = await onPhone("jordan");
    const seat = await seatOf(P, "jordan");
    const ps = await stateOf(P);
    const p6 = ps.episodes.find((e) => e.number === 6);
    const S = srv.load("src/lib/game/state-logic.js");
    const free = (S.default ?? S).pickEmEligibility(ps, p6.id, seat).available;
    const pick = (id, ago) => jordan("PUT", `/api/leagues/${P}/episodes/${p6.id}/picks`, { playerId: seat, castawayId: id, ...tap(ago) });
    const picked = async () => (await stateOf(P)).episodes.find((e) => e.number === 6).picks?.find((x) => x.playerId === seat)?.castawayId ?? null;
    await began(6 * MIN);
    r = await pick(free[0], early());
    check(r.status === 400 && /too late/.test(r.json.error) && (await picked()) !== free[0], "a pick in six minutes after the start: too late, said plainly", r.text);
    await began(3 * MIN);
    r = await pick(free[0], 9 * MIN);
    check(r.status === 200 && (await picked()) === free[0], "a pick tapped well before the start, in three after: it counts", r.text);
    await pool.query("INSERT INTO late_moves (user_id, league_id) SELECT $1, $2 FROM generate_series(1, 7)", [fx.users.jordan, P]);
    r = await pick(free[1], early());
    check(r.status === 409 && /a lot of late ones/.test(r.json.error) && (await picked()) === free[0], "the ninth of a night: no", r.text);

    // ---- an answer on a sheet ----
    await began(-60 * MIN);
    const spec = { spec: 1, span: { from: 6, to: null }, get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: "total" }, closes: "start", ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", closes: "start", settle: { by: "results", take: "out" } }] };
    r = await alex("POST", `/api/seasons/${fx.seasonId}/start?couch=${fx.couchId}`, { spec, name: "ZT late sheet", tell: false });
    const sheet = r.json?.leagueId;
    check(!!sheet, "a sheet started", r.text);
    if (sheet) {
      await strict(sheet);
      const q = `/api/seasons/${fx.seasonId}/answers?league=${sheet}`;
      const faces = (await alex("GET", q)).json.questions[0].faces.map((f) => f.id);
      const say = (id, ago) => alex("POST", q, { answers: { out: id }, ...(ago === null ? {} : tap(ago)) });
      const row = async () => (await pool.query("SELECT answer, late_at IS NOT NULL AS late FROM game_answers WHERE league_id = $1", [sheet])).rows[0] ?? null;
      r = await say(faces[0], 1_500);
      check(r.status === 200 && (await row())?.late === false, "answered an hour before: in time, never marked late", r.text);
      await pool.query("UPDATE game_answers SET updated_at = now() - interval '1 hour' WHERE league_id = $1", [sheet]);
      await began(3 * MIN);
      r = await say(faces[1], null);
      check(r.status === 409, "changed three minutes after the start by a page that says no time: no", r.text);
      heard.forgetHeard(fx.users.alex);
      r = await say(faces[1], early());
      check(r.status === 200 && (await row()).late === true && [].concat((await row()).answer)[0] === faces[1], "tapped before the start, in three minutes after: it counts, and it's marked late", r.text);
      r = await say(faces[2], 60_000);
      check(r.status === 409 && [].concat((await row()).answer)[0] === faces[1], "tapped two minutes after the start: no", r.text);
      r = await say(faces[1], early());
      check(r.status === 200, "the same again: in already", r.text);
      await began(7 * MIN);
      r = await say(faces[2], early());
      check(r.status === 409 && /too late/.test(r.json.error), "seven minutes after: too late, said plainly", r.text);
    }
  } finally {
    await pool.query("DELETE FROM late_moves WHERE user_id = ANY($1)", [Object.values(fx.users)]);
    await fixture.down(pool);
    await pool.end();
    await srv.close();
  }
  console.log(failed ? `${failed} FAILED` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
