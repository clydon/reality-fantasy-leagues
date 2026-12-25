/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couch as its own pages show it (the looks pass of 2026-12-23, docs/design-round/look-couch-spec.md): the bell, power rankings, by the
// numbers, who's won, a watch along to plan, running a game, and somebody with no couch. It stands on
// game-types-world.js's zt_nd couch in the middle of a season (Survivor 51 to Ep 5: Lineup League, Pool Party, Couch Cup and Rivals, alex running them),
// with two finished seasons behind it: five games over, riley the winner of four and alex of one, while alex has joined in the most.
//
//   node scripts/dev-test/look-couch-world.js up [--people=5|1|3|12] [--new] [--shelf]     writes .ui-atlas/look-couch/world.json
//       5   alex, riley, jordan, sam (two episodes behind) and casey, who's on the couch and plays nothing
//       1   alex alone on a couch    3   alex, riley and jordan    12   the four, eight more in every game, and casey (thirteen on the couch)
//       --new   the same people the day the couch was made: a show each, no games, nothing over
//       --shelf two more shows behind them (Big Brother 28 and The Traitors 4, a game each) and casey in every finished game: seven over among five
//   BASE=http://127.0.0.1:<port> node scripts/dev-test/look-couch-world.js bell     what's in alex's bell, by the app's own routes: a reveal, somebody
//       asking to join, a game to join, a watch along, a poll; and two finals held (written as push-core.js keeps them)
//   BASE=... node scripts/dev-test/look-couch-world.js changes     a few days of its games being changed, for Recent changes
//   BASE=... node scripts/dev-test/look-couch-world.js solo [--people=12] [--in]     a season's public pool three episodes in, for somebody on no
//       couch: zt_so_alex on Ep 5 (in it with --in), zt_so_sam on Ep 3; --people=0 is a pool nobody's in yet
//   node scripts/dev-test/look-couch-world.js down
//
// Sign in as zt_nd_<who>, password zt-pass-12345. Everybody's by first name with an animal for a face. The shows are "Survivor" and "The Traitors" on
// zt- slugs, with results nobody's real season had. A local database and zt rows only; `down` takes it all. One world at a time on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const world = require("./game-types-world");
const hub = require("./hub-fixture");
const more = require("./more-people");

const DIR = path.join(".ui-atlas", "look-couch");
const FILE = path.join(DIR, "world.json");
const FOUR = ["alex", "riley", "jordan", "sam"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** [slug, name, season, kind, who won]: riley four, alex one. */
const OVER = [
  ["zt-nd-s49-cup", "Couch Cup", 49, "classic-draft", "riley"],
  ["zt-nd-s49-pool", "Pool Party", 49, "pickem", "riley"],
  ["zt-nd-s50-cup", "Couch Cup", 50, "classic-draft", "riley"],
  ["zt-nd-s50-pool", "Pool Party", 50, "pickem", "alex"],
  ["zt-nd-s50-lineup", "Lineup League", 50, "active-roster", "riley"],
];
/** With `shelf`: [slug, name, its show's slug, its name and picture, season, kind, who won, days since it began]. */
const SHELF = [
  ["zt-nd-bb28-rules", "House Rules", "zt-nd-bigbrother", "Big Brother", "big-brother", 28, "active-roster", "jordan", 170],
  ["zt-nd-tr4-table", "Round Table", "zt-nd-traitors", "The Traitors", "traitors", 4, "classic-draft", "alex", 320],
];

/** The people left at the couch of three: the others' seats taken out of every game, then their accounts. */
async function fewer(pool, w, keep) {
  const { rows } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const gone = rows.filter((r) => !keep.includes(r.username.slice(6)));
  for (const id of Object.values(w.leagues)) {
    const { rows: [l] } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
    const { rows: seats } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = ANY($2::text[])", [id, gone.map((r) => r.id)]);
    const out = more.without(l.state, new Set(seats.map((r) => r.player_id)));
    out.players = l.state.players.filter((p) => !seats.some((r) => r.player_id === p.id));
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(out)]);
  }
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [gone.map((r) => r.id)]);
}

async function up(pool, { people = 5, fresh = false, shelf = false } = {}) {
  await down(pool);
  fs.mkdirSync(DIR, { recursive: true });
  const w = await world.up(pool, { state: "mid", bestBall: false });
  w.through = 5;
  if (people > 5) Object.assign(w.users, await more.add(pool, w, { people }));
  if (people === 1) await more.alone(pool, w);
  if (people === 3) await fewer(pool, w, FOUR.slice(0, 3));
  // By the names anybody would call them, with a poster each.
  await pool.query("UPDATE couches SET name = 'Sofa Club' WHERE id = $1", [w.couchId]);
  await pool.query("UPDATE shows SET name = 'Survivor', art_url = '/mock/showcase/art/survivor.jpg', backdrop_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'");
  await pool.query("UPDATE show_seasons SET name = 'Survivor 51' WHERE id = $1", [w.seasonId]);
  await pool.query("UPDATE shows SET name = 'The Traitors', art_url = '/mock/showcase/art/traitors.jpg', backdrop_url = '/mock/showcase/art/traitors.jpg' WHERE slug = 'zt-nd-traitors'");
  // Only this couch: casey's other one goes.
  const { rows: all } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const uid = Object.fromEntries(all.map((r) => [r.username.slice(6), r.id]));
  await pool.query("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE id <> $1 AND created_by = ANY($2::text[]))", [w.couchId, Object.values(uid)]);
  await pool.query("DELETE FROM couches WHERE id <> $1 AND created_by = ANY($2::text[])", [w.couchId, Object.values(uid)]);
  if (uid.casey) {
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, uid.casey]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 5) ON CONFLICT DO NOTHING", [uid.casey, w.seasonId]);
  }
  const seasons = {};
  const over = {};
  if (fresh) {
    await pool.query("DELETE FROM leagues WHERE couch_id = $1", [w.couchId]);
    w.leagues = {};
    await pool.query("UPDATE couch_members SET joined_at = now() - interval '20 minutes' WHERE couch_id = $1", [w.couchId]);
    await pool.query("DELETE FROM show_follows WHERE season_id <> $1 AND user_id = ANY($2::text[])", [w.seasonId, Object.values(uid)]);
    await pool.query("DELETE FROM couch_messages WHERE couch_id = $1", [w.couchId]).catch(() => {});
  } else {
    // The two seasons behind them, everyone who plays in each.
    const { rows: [{ id: show }] } = await pool.query("SELECT id FROM shows WHERE slug = 'zt-nd-survivor'");
    for (const [n, days] of [[49, 420], [50, 230]])
      seasons[n] = (
        await pool.query(
          `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count, art_url)
           VALUES ($1, $2, $3, 'completed', current_date - $4::int, '20:00', 'America/New_York', 90, $5, '/mock/showcase/art/survivor.jpg') RETURNING id`,
          [show, n, `Survivor ${n}`, days, hub.EPISODES]
        )
      ).rows[0].id;
    const seats = [...FOUR, ...(shelf ? ["casey"] : [])].filter((x) => uid[x]);
    const added = people > 5 ? more.NAMES.slice(0, people - 4) : [];
    if (shelf)
      for (const [, , at, called, art, n, , , days] of SHELF) {
        const { rows: [s] } = await pool.query(
          `INSERT INTO shows (slug, name, created_by, art_url, backdrop_url) VALUES ($1, $2, $3, $4, $4) ON CONFLICT (slug) DO UPDATE SET art_url = EXCLUDED.art_url RETURNING id`,
          [at, called, uid.alex, `/mock/showcase/art/${art}.jpg`]
        );
        seasons[`${at}/${n}`] = (
          await pool.query(
            `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
             VALUES ($1, $2, $3, 'completed', current_date - $4::int, '20:00', 'America/New_York', 60, $5) RETURNING id`,
            [s.id, n, `${called} ${n}`, days, hub.EPISODES]
          )
        ).rows[0].id;
      }
    for (const [slug, name, n, type, winner, at] of [...OVER, ...(shelf ? SHELF.map((x) => [x[0], x[1], x[5], x[6], x[7], x[2]]) : [])]) {
      let state = hub.finished(type, n, seats.includes(winner) ? winner : seats[0], seats);
      if (at) state.settings.showId = at;
      let ids = Object.fromEntries(seats.map((x) => [x, state.players.find((p) => p.name === x).id]));
      if (added.length) {
        const wide = more.seated(state, added);
        state = wide.state;
        ids = { ...ids, ...Object.fromEntries(added.map((x, i) => [x.toLowerCase(), wide.added[i]])) };
      }
      for (const p of state.players) p.name = cap(p.name);
      const { rows: [{ id }] } = await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [
        name, slug, slug.replace(/[^a-z0-9]/g, "").slice(4, 11).toUpperCase().padEnd(7, "O"), JSON.stringify(state), uid.alex, w.couchId,
      ]);
      over[slug] = id;
      // Made as its season began, so what finished last is what aired last.
      await pool.query("UPDATE leagues l SET created_at = ss.premiere_date FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE l.id = $1 AND s.slug = $2 AND ss.season_number = $3", [id, state.settings.showId, n]);
      for (const [who, pid] of Object.entries(ids))
        await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [id, uid[who], pid, who === "alex" ? "commissioner" : "member", hub.EPISODES]);
    }
    for (const s of Object.values(seasons))
      for (const id of Object.values(uid)) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [id, s, hub.EPISODES]);
  }
  await pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(uid)]);
  // Nobody new to the site: no tour, nothing to be told.
  await pool.query("UPDATE couch_members SET joined_at = now() - interval '430 days' WHERE couch_id = $1 AND NOT $2", [w.couchId, fresh]);
  const out = { people, fresh, couchId: w.couchId, seasonId: w.seasonId, seasons, leagues: w.leagues, over, users: uid };
  fs.writeFileSync(FILE, JSON.stringify(out, null, 1));
  return out;
}

/** Somebody's own calls to the app that's up, on a session of their own made here (as drive.js signs a phone in): a built server lets three in every
 *  ten seconds, and this world wants seven. A zt_ person only. */
async function sessionOf(pool, username) {
  if (!/^zt_/.test(username)) throw new Error("a zt_ person");
  const { rows: [u] } = await pool.query('SELECT id FROM "user" WHERE username = $1', [username]);
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, u.id]);
  return { name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`) };
}
async function callsOf(pool, username) {
  const base = process.env.BASE || "http://localhost:3000";
  const it = await sessionOf(pool, username);
  const cookie = `${it.name}=${it.value}`;
  return {
    async call(method, url, body) {
      const r = await fetch(base + url, { method, headers: { cookie, origin: base, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
  };
}

/** Alex's bell, by the app's own routes, then two of a sport's finals as push-core.js keeps them. */
async function bell(pool) {
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const as = (who) => callsOf(pool, `zt_nd_${who}`);
  const ok = (r, what) => {
    if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    return r.body;
  };
  const rest = (ms) => new Promise((done) => setTimeout(done, ms));
  await pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(w.users)]);
  // The season's own past: what the bell kept of Ep 5, by the reveal's route.
  await pool.query("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId]);
  await pool.query("UPDATE league_memberships SET results_seen_through = 4 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [w.users.alex, Object.values(w.leagues)]);
  const alex = await as("alex");
  ok(await alex.call("POST", `/api/seasons/${w.seasonId}/reveal`, { episode: 5, couch: w.couchId }), "alex's reveal");
  await rest(7000);
  await pool.query("UPDATE notifications SET created_at = created_at - interval '3 days' WHERE user_id = $1", [w.users.alex]);
  await pool.query("INSERT INTO user_settings (user_id, notes_read_at) VALUES ($1, now() - interval '2 days') ON CONFLICT (user_id) DO UPDATE SET notes_read_at = now() - interval '2 days'", [w.users.alex]);
  // Casey asks to join Lineup League, which asks first.
  if (w.users.casey) {
    ok(await alex.call("PATCH", `/api/seasons/${w.seasonId}/backstage/settings?couch=${w.couchId}`, { leagueId: w.leagues.W1, set: { joinMode: "ask" }, text: "New people ask before they join" }), "ask first");
    ok(await (await as("casey")).call("POST", `/api/couches/${w.couchId}/games/${w.leagues.W1}`, { action: "ask" }), "casey asks");
  }
  if (w.users.riley) {
    const riley = await as("riley");
    const plan = await riley.call("POST", `/api/seasons/${w.seasonId}/plans?couch=${w.couchId}`, { episode: 6, how: "live", invite: [w.users.alex] });
    ok(plan, "riley's plan");
  }
  if (w.users.jordan) {
    // A game of Jordan's that Alex isn't in, as Start a game leaves it.
    const nf = require("./new-fixture");
    const [side] = await nf.moreGames(pool, [{ slug: "zt-nd-side", name: "Weekly Goals", type: "pickem", players: ["riley", "jordan"].filter((x) => w.users[x]), commissioner: "jordan" }]);
    await pool.query("UPDATE leagues SET couch_id = $2 WHERE id = $1", [side, w.couchId]);
    const s = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [side])).rows[0].state);
    for (const p of s.players) p.name = cap(p.name);
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [side, JSON.stringify(s)]);
    await keep(pool, w.users.alex, "gameStarted", `started:${side}`, w.seasonId, "Jordan started Weekly Goals", "Survivor 51, from Episode 6.", `/show/${w.seasonId}/games`, 95);
    w.side = side;
    fs.writeFileSync(FILE, JSON.stringify(w, null, 1));
  }
  const { rows: people } = await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1", [w.couchId]);
  if (people.length > 2) await keep(pool, w.users.alex, "couchJoined", `couch-joined:${w.couchId}:${w.users.casey ?? "x"}`, null, "Casey joined Sofa Club", "Say hi, and ask them what they're watching.", "/home", 60 * 30);
  // Two questions on one football game Alex hasn't watched: held, so nothing says how they went.
  const sport = require("./many-sports");
  const { nfl } = await sport.up(pool, w.users.alex, { teams: 1, slate: false, nba: 0, follows: ["17"], league: true });
  for (const [i, t] of ["Right on Patriots to win", "Wrong on over 41.5"].entries())
    await keep(pool, w.users.alex, "finalScores", `sportsdone:${w.couchId}:${i}`, nfl[0], t, "Patriots 24, Jets 10", `/league/football/nfl/game/zt401`, 60 * 9 + i, { title: "Patriots at Jets is over", body: "Your result is hidden", events: ["zt401"] });
  await rest(2500);
  const { rows } = await pool.query("SELECT type, title, body, link, key, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC", [w.users.alex]);
  return rows;
}
/** A few days of the couch's games being changed (Recent changes): Riley handed part of one, lineups hidden, and Ep 5's results in on their own. */
async function changes(pool) {
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const alex = await callsOf(pool, "zt_nd_alex");
  const ok = (r, what) => {
    if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  };
  const at = `/api/seasons/${w.seasonId}/backstage`;
  await pool.query("DELETE FROM league_changes WHERE league_id = ANY($1::uuid[]) AND kind <> 'settings'", [Object.values(w.leagues)]);
  if (w.users.riley) ok(await alex.call("PUT", `${at}/members/${encodeURIComponent(w.users.riley)}?couch=${w.couchId}`, { role: "admin", leagueIds: [w.leagues.W3] }), "riley helps");
  ok(await alex.call("PATCH", `${at}/settings?couch=${w.couchId}`, { leagueId: w.leagues.W1, set: { hideStartersUntilLock: true }, text: "Lineups hidden until each episode starts" }), "lineups hidden");
  await pool.query("UPDATE league_changes SET created_at = created_at - interval '3 days' WHERE league_id = $1 AND kind = 'role'", [w.leagues.W3]);
  // As recordChange keeps them (change-log.ts): Ep 5's answer, pasted by Riley, over every game here, too late to undo.
  for (const [kind, text, ago] of [["results.full", "Episode 5: the points are in", 27 * 60], ["results.quick", "Episode 5: who went home is in", 28 * 60]]) {
    const batch = crypto.randomUUID();
    for (const id of Object.values(w.leagues))
      await pool.query("INSERT INTO league_changes (batch, league_id, user_id, kind, tier, episode, text, detail, created_at) VALUES ($1, $2, $3, $4, 2, 5, $5, '{\"own\":true,\"count\":21}', now() - make_interval(mins => $6))", [batch, id, w.users.riley ?? w.users.alex, kind, text, ago]);
  }
  const { rows } = await pool.query("SELECT kind, text, created_at FROM league_changes WHERE league_id = ANY($1::uuid[]) ORDER BY created_at DESC", [Object.values(w.leagues)]);
  return rows;
}

/** A season's public pool with nobody's couch behind it: solo-fixture.js's people and `people` in all in its pool, three episodes in, the runs of right
 *  picks all different. zt_so_alex is on Ep 5 and in it only with --in; zt_so_sam is on Ep 3 and never is. */
async function solo(pool, { people = 12, joined = false } = {}) {
  const fixture = require("./solo-fixture");
  const fx = await fixture.up(pool);
  await pool.query("UPDATE shows SET name = 'Survivor', art_url = '/mock/showcase/art/survivor.jpg', backdrop_url = '/mock/showcase/art/survivor.jpg' WHERE id = $1", [fx.showId]);
  await pool.query("UPDATE show_seasons SET name = 'Survivor 51', art_url = '/mock/showcase/art/survivor.jpg' WHERE id = $1", [fx.seasonId]);
  for (const who of [...(people > 0 ? ["riley"] : []), ...(people > 1 ? ["jordan"] : []), ...(joined ? ["alex"] : [])]) {
    const r = await (await callsOf(pool, fixture.username(who))).call("POST", `/api/seasons/${fx.seasonId}/pool`, { action: "join" });
    if (r.status >= 300) throw new Error(`${who} joins: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  }
  const { rows } = await pool.query("SELECT id, state FROM leagues WHERE solo = 'public' AND solo_season_id = $1", [fx.seasonId]);
  if (rows.length) {
    const s = S.migrateLeagueState(rows[0].state);
    const seats = (await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [rows[0].id])).rows;
    // Names of their own: two of them called what the couch's are read as the same people.
    const called = { riley: "Morgan", jordan: "Taylor" };
    for (const p of s.players) {
      const who = seats.find((x) => x.player_id === p.id).username;
      p.name = called[who.slice(6)] ?? cap(who.slice(6));
      await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [who, p.name]);
    }
    for (const name of more.NAMES.slice(0, Math.max(0, people - s.players.length))) {
      const id = crypto.randomUUID();
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $2, now(), now())`, [id, name, `zt_so_${name.toLowerCase()}@example.invalid`, `zt_so_${name.toLowerCase()}`]);
      const p = S.addPlayer(s, name);
      delete p.lateJoin;
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [rows[0].id, id, p.id]);
    }
    S.setGame(s, { ...S.gameOf(s), span: { from: 3, to: null } });
    // Eps 3 to 5 picked: right is somebody still in after them; the nth seat got one wrong, each a different night.
    const at = (i) => s.castaways.find((x) => x.name === fixture.nameOf(fixture.FACES[i])).id;
    s.players.forEach((p, n) => {
      delete p.lateJoin;
      for (const e of [3, 4, 5]) {
        const ep = s.episodes.find((x) => x.number === e);
        ep.picks = [...(ep.picks || []).filter((x) => x.playerId !== p.id), { playerId: p.id, castawayId: n > 1 && e === 3 + (n % 3) ? at(e - 1) : at(5 + ((n * 4 + e) % 13)) }];
      }
    });
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [rows[0].id, JSON.stringify(s)]);
  }
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, "solo.json"), JSON.stringify({ seasonId: fx.seasonId, leagueId: rows[0]?.id ?? null, users: fx.users }, null, 1));
  return rows.length ? people : 0;
}

/** A line as push-core.js keep() writes it, `ago` minutes old. */
const keep = (pool, userId, type, key, seasonId, title, body, link, ago, safe = null) =>
  pool.query(
    `INSERT INTO notifications (user_id, type, key, season_id, title, body, link, safe, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() - make_interval(mins => $9)) ON CONFLICT DO NOTHING`,
    [userId, type, key, seasonId, title, body, link, safe ? JSON.stringify(safe) : null, ago]
  );

async function down(pool) {
  await require("./solo-fixture").down(pool);
  await require("./many-sports").down(pool);
  await hub.down(pool);
  await world.down(pool);
}

module.exports = { up, bell, changes, solo, down, sessionOf, callsOf, FILE, DIR };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("look-couch-world runs against a local database only");
  const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const cmd = process.argv[2];
  (cmd === "up"
    ? up(pool, { people: Number(arg("people", "5")), fresh: process.argv.includes("--new"), shelf: process.argv.includes("--shelf") }).then((w) => console.log(`[look-couch] up: ${Object.keys(w.users).length} people, ${Object.keys(w.leagues).length} games on, ${Object.keys(w.over).length} over; sign in as zt_nd_alex`))
    : cmd === "bell"
      ? bell(pool).then((rows) => console.log(rows.map((r) => `${r.type.padEnd(16)} ${r.title} | ${r.body}`).join("\n")))
      : cmd === "changes"
        ? changes(pool).then((rows) => console.log(rows.map((r) => `${r.kind.padEnd(16)} ${r.text}`).join("\n")))
      : cmd === "solo"
        ? solo(pool, { people: Number(arg("people", "12")), joined: process.argv.includes("--in") }).then((n) => console.log(`[look-couch] a pool with ${n} in it; sign in as zt_so_alex`))
      : cmd === "down"
        ? down(pool).then(() => console.log("[look-couch] down"))
        : Promise.reject(new Error("usage: up [--people=5|1|3|12] [--new] | bell | changes | solo [--people=12] [--in] | down")))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
