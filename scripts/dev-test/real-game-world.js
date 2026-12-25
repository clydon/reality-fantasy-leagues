// Dev-only world: a live test on a REAL game (the user, 2026-12-20: "a handful of live test games tonight with the lion vikings
// game"). The zt_nd couch (new-fixture.js) cut to three: alex (shows sports scores), sam (hides them, the default) and casey (on the
// couch, in no game). On one real ESPN event (read from ESPN's public API by the app's own routes, never a stand-in):
//   callIt    a Call it (who wins): alex the away side, sam the home side
//   total     the over/under on total points (the couch's question, ESPN's line): alex over, sam under
//   few       Pick a few (three players by receiving yards): alex's, sam in, three each
//   squares   Squares: alex's, sam in, 40 squares each (20 left nobody's)
//   draft     the Game-night draft (three each, a snake): alex's, sam in, drafted
//   pickem    the week's Pick'em, when the slate's week will start one: alex's, sam in, each picks what's still to come
//
// Rule 2: once the game has begun nobody can pick. So `up` first asks the real routes as the game stands (`refusals`: each start's and
// pick's answer, said in the notes), then makes the games as if before kickoff: it moves the event's STORED start (season_events,
// sports_events, its lone episode's air time) an hour ahead (a final already kept, its box set aside meanwhile: setKeptAside), makes
// every game, join, pick, square and draft pick through the real routes, then puts the stored start back to ESPN's kickoff and asks
// again (alex's Call it change, a square, a draft pick: refused).
// Nothing is written to a game's answers or results by hand; the stored start is the one thing written directly.
//
//   node scripts/dev-test/real-game-world.js up --event=401873138 [--league=football/nfl] [--out=.ui-atlas/real-game/world.json]
//        [--add]   a second real game on the couch a first `up` made (the NBA and the NHL one night), with its own --out:
//        real-game-world.js up --event=401892991 --league=hockey/nhl --add --out=.ui-atlas/real-game/nhl.json
//   node scripts/dev-test/redesign-map-world.js up --real=401873138      (the same)
//   node scripts/dev-test/real-game-world.js status --event=401873138   the game's state as the app's live route reads it
//   node scripts/dev-test/real-game-world.js pick-few --alex="A,B,C" --sam="D,E,F"   Pick a few's picks by name, as if before kickoff
//   node scripts/dev-test/real-game-world.js pre-up --event=<a game still to come>   the pre-kickoff pass's own couch (below)
//   node scripts/dev-test/real-game-world.js lock|unlock --event=<id>    its kickoff faked (stored start a minute ago) or put back
//   VAPID_PRIVATE_KEY= node scripts/dev-test/real-game-world.js job [--world=...]   the sports job's finals and pushes (a Squares pay,
//        a game's final) for the world's games alone, as production's hourly job would tell them: the bell keeps each line
//   node scripts/dev-test/real-game-world.js down                        the zt_nd couch and its games (new-fixture.js down), the
//        pre-kickoff couch too (pre-down: that alone)
//   const real = require("./real-game-world"); const w = await real.up(pool, { event }); ... await real.down(pool);
//
// Needs the app (BASE: the lane's dev server, with the AI key, push key and bot blank) and the local database; refuses any other
// database. zt_nd people only; sign in as zt_nd_<who>, password zt-pass-12345. Asks ESPN (public) through the app, and once here
// for the event's teams.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const Ways = require("./game-ways");
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
const BASE = process.env.BASE || "http://localhost:3031";
const PEOPLE = ["alex", "sam", "casey"];
const HR = 3600_000;
/** Squares' deal: a fixed shuffle of the 100, alex the 1st and 3rd of each five, sam the 2nd and 4th, the 5th nobody's. */
const DECK = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => ((a * 37) % 101) - ((b * 37) % 101));

/** The event's teams and kickoff, from ESPN's public summary (the one outside read this script makes itself). */
async function eventOf(league, event) {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/summary?event=${event}`);
  if (!r.ok) throw new Error(`ESPN's summary for ${event}: ${r.status}`);
  const j = await r.json();
  const c = j.header.competitions[0];
  const side = (k) => {
    const t = c.competitors.find((x) => x.homeAway === k);
    return { id: String(t.team.id), abbr: t.team.abbreviation, name: t.team.displayName, score: Number(t.score ?? 0) };
  };
  return { home: side("home"), away: side("away"), kickoff: c.date, state: c.status.type.state, detail: c.status.type.shortDetail, period: c.status.period, clock: c.status.displayClock };
}

/** Move the event's stored start (and its lone episode's air time) to `at`: the one direct write (rule 2's clock). */
async function moveStart(pool, league, event, at) {
  await pool.query("UPDATE season_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [league, event, at]);
  await pool.query(
    `UPDATE season_episodes se SET air_at = $3 FROM season_events ev
      WHERE ev.league = $1 AND ev.event_id = $2 AND se.season_id = ev.season_id AND se.number = ev.episode
        AND NOT EXISTS (SELECT 1 FROM season_events o WHERE o.season_id = ev.season_id AND o.episode = ev.episode AND o.event_id <> ev.event_id)`,
    [league, event, at]
  );
  await pool.query("UPDATE sports_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [league, event, at]);
}

/** A finished game's kept final (its box: sports_events.lines) set aside while the couch makes its games, as it stood before the job
 *  kept it: a game whose final is kept is over for every route, whatever its stored start says (release 1.1's checks: the NBA test's
 *  IND at LAC, kept by release 1's job, refused every pick as "closed when Episode 28 started"). Gives back a restore. */
async function setKeptAside(pool, league, event) {
  const { rows } = await pool.query("SELECT lines, lines_at FROM sports_events WHERE league = $1 AND event_id = $2 AND lines IS NOT NULL", [league, event]);
  if (!rows[0]) return async () => {};
  await pool.query("UPDATE sports_events SET lines = NULL WHERE league = $1 AND event_id = $2", [league, event]);
  return async () => {
    await pool.query("UPDATE sports_events SET lines = $3::jsonb, lines_at = $4 WHERE league = $1 AND event_id = $2 AND lines IS NULL", [league, event, JSON.stringify(rows[0].lines), rows[0].lines_at]);
  };
}

const short = (r) => `${r.status} ${typeof r.body === "string" ? r.body.slice(0, 160) : JSON.stringify(r.body).slice(0, 200)}`;

/** The zt_nd couch cut to alex, sam and casey, first names on the plates, each one's hub this couch (alex shows sports scores). */
async function couchUp(pool, notes, add = false) {
  if (!add) await fixture.up(pool);
  const couch = (await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' ORDER BY created_at DESC LIMIT 1")).rows[0]?.id;
  if (!couch) throw new Error("the zt_nd couch didn't come up");
  // Three on the couch: alex, sam and casey (riley and jordan off it; their Survivor seats stay as new-fixture made them).
  await pool.query(`DELETE FROM couch_members WHERE couch_id = $1 AND user_id IN (SELECT id FROM "user" WHERE username IN ('zt_nd_riley', 'zt_nd_jordan'))`, [couch]);
  await pool.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
      WHERE c.id = $1 AND u.username = 'zt_nd_casey' AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
    [couch]
  );
  // First names on the plates (user.name only: the usernames, the sign-in and the zt key, stay zt_nd_<who>).
  for (const who of PEOPLE) await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [fixture.username(who), who[0].toUpperCase() + who.slice(1)]);
  const callers = new Map();
  const call = async (who) => {
    if (!callers.has(who)) callers.set(who, await signIn({ user: fixture.username(who), pass: fixture.PASSWORD }));
    return callers.get(who);
  };
  for (const who of PEOPLE) {
    const r = await (await call(who)).call("PUT", "/api/me/profile", { hubCouch: couch, ...(who === "alex" ? { hideSportsScores: false } : {}) });
    if (r.status !== 200) notes.push(`${who}'s profile didn't take: ${short(r)}`);
  }
  return { couch, call };
}

async function up(pool, o = {}) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("real-game-world runs against a local database only");
  const league = o.league ?? "football/nfl";
  const event = String(o.event ?? "");
  if (!/^\d+$/.test(event)) throw new Error("--event=<ESPN event id>");
  const ev = await eventOf(league, event);
  const notes = [];
  const refusals = [];
  const { couch, call } = await couchUp(pool, notes, !!o.add);
  if (o.couchOnly) return { couch, league, event, ev, games: {}, notes, refusals, password: fixture.PASSWORD, headers: {}, events: { EJ: event, live: event }, people: Object.fromEntries(PEOPLE.map((p) => [p, fixture.username(p)])) };
  const { home, away } = ev;
  const alex = await call("alex");
  const sam = await call("sam");
  const start = (who, game, extra = {}) => who.call("POST", `/api/sports/start?couch=${couch}`, { league, team: home.id, games: [event], game, tell: false, another: true, ...extra });

  // 1. As the game stands (begun): what each start and pick says.
  if (ev.state !== "pre") {
    refusals.push(["alex: Call it pick (the away side)", short(await alex.call("POST", `/api/sports/call?couch=${couch}`, { league, event, team: away.id, side: away.id }))]);
    for (const game of ["squares", "short", "pickAFew"]) refusals.push([`alex: start ${game}`, short(await start(alex, game))]);
    refusals.push(["alex: the over/under (total) answer", short(await alex.call("POST", `/api/sports/ask?couch=${couch}`, { league, event, team: home.id, id: "total", answer: "over" }))]);
    refusals.push(["alex: start the week's Pick'em", short(await alex.call("POST", `/api/sports/start?couch=${couch}`, { league, slate: {}, game: "pickem", only: true, tell: false }))]);
  }

  // 2. Before kickoff, as stored: the event's start an hour ahead while the couch makes its games (the real routes throughout).
  const stored = (await pool.query("SELECT count(*)::int AS n FROM season_events WHERE league = $1 AND event_id = $2", [league, event])).rows[0].n;
  if (!stored) {
    // The refusals above may have left no season holding the event: following the home team makes its season (the real route).
    await alex.call("POST", "/api/sports/follow", { league, team: home.id, follow: true });
  }
  const restoreKept = await setKeptAside(pool, league, event);
  await moveStart(pool, league, event, new Date(Date.now() + HR));
  const games = {};
  const joinAll = async (key, leagueId, who = ["sam"]) => {
    const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
    for (const w of who) {
      const j = await Ways.join((await call(w)), { code: rows[0].join_code });
      if (j.status !== 200) notes.push(`${w} didn't join ${key}: ${short(j)}`);
    }
  };
  const seatOf = async (leagueId, who) =>
    (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [leagueId, fixture.username(who)])).rows[0]?.player_id;
  try {
    // The Call it: alex the away side (starts it), sam the home side (joins and answers).
    for (const [who, side] of [["alex", away.id], ["sam", home.id]]) {
      const r = await (await call(who)).call("POST", `/api/sports/call?couch=${couch}`, { league, event, team: side, side });
      if (r.status !== 200 || !r.body?.game) notes.push(`${who}'s Call it didn't take: ${short(r)}`);
      else games.callIt = { leagueId: r.body.game.leagueId, seasonId: r.body.game.seasonId, name: "Call it" };
    }
    // The over/under: the couch's total question at the line the screen shows (ESPN's, when it has one).
    for (const [who, answer] of [["alex", "over"], ["sam", "under"]]) {
      let r;
      for (let i = 0; i < 6; i++) {
        r = await (await call(who)).call("POST", `/api/sports/ask?couch=${couch}`, { league, event, team: home.id, id: "total", answer });
        if (r.status !== 409 || !/people yet/.test(JSON.stringify(r.body))) break;
        await new Promise((ok) => setTimeout(ok, 1500));
      }
      if (r.status !== 200 || !r.body?.ask) notes.push(`${who}'s over/under didn't take: ${short(r)}`);
      else games.total = { leagueId: r.body.ask.leagueId, seasonId: r.body.ask.seasonId, name: "Total points", line: r.body.ask.line ?? null };
    }
    // Squares: 40 each, dealt alternately from a fixed shuffle, 20 left nobody's.
    let r = await start(alex, "squares");
    if (r.status !== 200) notes.push(`squares didn't start: ${short(r)}`);
    else {
      games.squares = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name: "Squares" };
      await joinAll("squares", r.body.leagueId);
      const deck = DECK;
      for (const [who, cells] of [["alex", deck.filter((_, i) => i % 5 === 0 || i % 5 === 2)], ["sam", deck.filter((_, i) => i % 5 === 1 || i % 5 === 3)]]) {
        const seat = await seatOf(r.body.leagueId, who);
        const t = seat && (await (await call(who)).call("PUT", `/api/leagues/${r.body.leagueId}/squares`, { playerId: seat, cells: cells.sort((a, b) => a - b) }));
        if (!t || t.status !== 200) notes.push(`${who}'s squares didn't take: ${t ? short(t) : "no seat"}`);
      }
    }
    // Pick a few: three each, the question's first faces by its own order (alex the 1st, 3rd, 5th; sam the 2nd, 4th, 6th).
    r = await start(alex, "pickAFew");
    if (r.status !== 200) notes.push(`pick a few didn't start: ${short(r)}`);
    else {
      games.few = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name: "Pick a few" };
      await joinAll("few", r.body.leagueId);
      const url = `/api/seasons/${r.body.seasonId}/answers?league=${r.body.leagueId}`;
      for (const [who, at] of [["alex", [0, 2, 4]], ["sam", [1, 3, 5]]]) {
        const me = await call(who);
        let q = null;
        for (let i = 0; i < 6 && !q?.faces?.length; i++) {
          q = (await me.call("GET", url)).body.questions?.find((x) => x.answer === "person" && x.pick);
          if (!q?.faces?.length) await new Promise((ok) => setTimeout(ok, 1500));
        }
        const ids = at.map((i) => q?.faces?.[i]?.id).filter(Boolean);
        const a = q && (await me.call("POST", url, { answers: { [q.id]: ids } }));
        if (!a || a.status !== 200) notes.push(`${who}'s pick a few didn't take: ${a ? short(a) : "no question"}`);
        else games.few[who] = q.faces.filter((f) => ids.includes(f.id)).map((f) => f.name);
      }
    }
    // The Game-night draft: alex's, sam in, started and drafted (each turn the best ranked left).
    r = await start(alex, "short");
    if (r.status !== 200) notes.push(`the draft didn't start: ${short(r)}`);
    else {
      const { leagueId, seasonId } = r.body;
      games.draft = { leagueId, seasonId, name: "Fantasy draft" };
      await joinAll("draft", leagueId);
      const st = await alex.call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "start" });
      if (st.status !== 200) notes.push(`the draft didn't open: ${short(st)}`);
      const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [leagueId])).rows.map((x) => [x.player_id, x.username.replace(/^zt_nd_/, "")]));
      for (let i = 0; i < 20; i++) {
        const d = await alex.call("GET", `/api/seasons/${seasonId}/draft?couch=${couch}`);
        const g = (d.body.games ?? []).find((x) => x.leagueId === leagueId);
        if (!g || g.phase !== "live") break;
        const who = seats.get(g.turns[g.made]);
        const taken = new Set(Object.keys(g.owners ?? {}).filter((id) => (g.owners[id] ?? []).length));
        const left = [...g.cast].filter((f) => !taken.has(f.id)).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
        let ok = false;
        for (const f of left.slice(0, 5)) {
          const pk = await (await call(who)).call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "pick", castawayId: f.id, n: g.made + 1 });
          if (pk.status === 200) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          notes.push(`the draft: ${who}'s pick ${g.made + 1} didn't take`);
          break;
        }
      }
    }
    // The week's Pick'em, where the slate will start one: alex's, sam in, alex the away side everywhere, sam the home side.
    r = await alex.call("POST", `/api/sports/start?couch=${couch}`, { league, slate: {}, game: "pickem", only: true, tell: false });
    if (r.status !== 200) notes.push(`the week's Pick'em didn't start: ${short(r)}`);
    else {
      games.pickem = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name: "Pick'em" };
      await joinAll("pickem", r.body.leagueId);
      const url = `/api/seasons/${r.body.seasonId}/answers?league=${r.body.leagueId}`;
      for (const [who, way] of [["alex", "away"], ["sam", "home"]]) {
        const me = await call(who);
        const q = (await me.call("GET", url)).body.questions?.find((x) => x.each === "game");
        // A game's home side is the one marked home, else the second (as redesign-map-world.js reads a slate's sides).
        const homeOf = (g) => g.sides.find((s) => s.home)?.id ?? g.sides[1].id;
        const picks = Object.fromEntries((q?.games ?? []).filter((g) => !g.started && g.sides?.length === 2).map((g) => [g.id, way === "home" ? homeOf(g) : g.sides.find((s) => s.id !== homeOf(g)).id]));
        const a = q && (await me.call("POST", url, { answers: { [q.id]: picks } }));
        if (!a || a.status !== 200) notes.push(`${who}'s Pick'em didn't take: ${a ? short(a) : "no question"}`);
      }
    }
  } finally {
    // 3. Back to ESPN's kickoff: the game has begun, as it really has (its kept final, if any, back too).
    await moveStart(pool, league, event, new Date(ev.kickoff));
    await restoreKept();
  }

  // 4. Rule 2 again, now the couch's games are on: alex changes the Call it, takes a free square, makes another draft pick.
  if (ev.state !== "pre") {
    refusals.push(["alex: change the Call it to the home side", short(await alex.call("POST", `/api/sports/call?couch=${couch}`, { league, event, team: home.id, side: home.id }))]);
    if (games.squares) {
      const seat = await seatOf(games.squares.leagueId, "alex");
      // One of the 20 nobody took (the deal's every 5th from the 5th), added to alex's own.
      const mine = DECK.filter((_, i) => i % 5 === 0 || i % 5 === 2);
      const free = DECK[4];
      refusals.push([`alex: take another square (${free})`, short(await alex.call("PUT", `/api/leagues/${games.squares.leagueId}/squares`, { playerId: seat, cells: [...mine, free].sort((a, b) => a - b) }))]);
    }
    if (games.draft) {
      const d = await alex.call("GET", `/api/seasons/${games.draft.seasonId}/draft?couch=${couch}`);
      const g = (d.body.games ?? []).find((x) => x.leagueId === games.draft.leagueId);
      const free = (g?.cast ?? []).find((f) => !(g.owners?.[f.id] ?? []).length);
      refusals.push([`alex: a draft pick (the draft ${g?.phase ?? "?"}, ${g?.made ?? "?"} made)`, free ? short(await alex.call("POST", `/api/seasons/${games.draft.seasonId}/draft`, { leagueId: games.draft.leagueId, action: "pick", castawayId: free.id, n: (g?.made ?? 0) + 1 })) : "nobody free"]);
    }
  }
  // sports-types-shots.js reads this world as it reads redesign-map-world's (--world=, --league=): each game's event, the matchup's
  // event as EJ (call-live, live), the Pick'em as `week` (page-S1, its race), the password; no stand-in header (real ESPN).
  for (const g of Object.values(games)) g.event = event;
  if (games.pickem) games.week = games.pickem;
  return { couch, league, event, ev, games, notes, refusals, password: fixture.PASSWORD, headers: {}, events: { EJ: event, live: event }, people: Object.fromEntries(PEOPLE.map((p) => [p, fixture.username(p)])) };
}

/** Run `fn` as if before kickoff (the event's stored start an hour ahead, a kept final set aside), then put both back, whatever happens. */
async function beforeKickoff(pool, league, event, fn) {
  const ev = await eventOf(league, event);
  const restoreKept = await setKeptAside(pool, league, event);
  await moveStart(pool, league, event, new Date(Date.now() + HR));
  try {
    return await fn();
  } finally {
    await moveStart(pool, league, event, new Date(ev.kickoff));
    await restoreKept();
  }
}

/** Pick a few's picks by name (as if before kickoff): `names` { alex: [three names], sam: [...] }, matched on the question's faces. */
async function pickFew(pool, w, names) {
  const g = w.games.few;
  const url = `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`;
  return beforeKickoff(pool, w.league, w.event, async () => {
    const out = {};
    for (const [who, want] of Object.entries(names)) {
      const me = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD });
      const q = (await me.call("GET", url)).body.questions?.find((x) => x.answer === "person" && x.pick);
      const ids = want.map((n) => q?.faces?.find((f) => f.name === n)?.id).filter(Boolean);
      const a = await me.call("POST", url, { answers: { [q.id]: ids } });
      out[who] = `${ids.length} of ${want.length} found; ${short(a)}`;
    }
    return out;
  });
}

// The pre-kickoff pass (the user, 2026-12-20: "We can fake a pre kickoff too"): its own couch, "ZT Pre-kickoff", with its own people
// (zt_pk_alex shows sports scores, zt_pk_sam hides them), so nothing it does reaches the live couch's games or rows. On a game still
// to come (really before kickoff on ESPN), alex starts nothing: the people make their picks, squares and draft through the screens
// (real-pre-kickoff-shots.js); `lock` then moves the event's stored start a minute into the past (the kickoff, faked) and `unlock`
// puts it back to ESPN's. The event's stored start is shared with any season holding it (a slate's Pick'em too): unlock straight after.
const PRE = ["alex", "sam"];
const preName = (who) => `zt_pk_${who}`;
async function preDown(pool) {
  const { rows } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_pk\\_%'`);
  const ids = rows.map((u) => u.id);
  if (!ids.length) return;
  const { rows: groups } = await pool.query(`SELECT DISTINCT group_id FROM leagues WHERE created_by = ANY($1::text[]) AND group_id IS NOT NULL`, [ids]);
  await pool.query(`DELETE FROM leagues WHERE created_by = ANY($1::text[])`, [ids]);
  if (groups.length) await pool.query(`DELETE FROM league_groups WHERE id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM leagues l WHERE l.group_id = league_groups.id)`, [groups.map((g) => g.group_id)]);
  await pool.query(`DELETE FROM couches WHERE created_by = ANY($1::text[])`, [ids]);
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [ids]);
}
async function preUp(pool, o = {}) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("real-game-world runs against a local database only");
  const league = o.league ?? "football/nfl";
  const event = String(o.event ?? "");
  const ev = await eventOf(league, event);
  if (ev.state !== "pre") throw new Error(`${event} has begun (${ev.detail}): the pre-kickoff pass needs a game still to come`);
  await preDown(pool);
  const crypto = require("crypto");
  const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(fixture.PASSWORD);
  const users = {};
  for (const who of PRE) {
    users[who] = id();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [
      users[who], who[0].toUpperCase() + who.slice(1), `${preName(who)}@example.invalid`, preName(who),
    ]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[who], hash]);
  }
  const couch = (await pool.query(`INSERT INTO couches (name, created_by) VALUES ('ZT Pre-kickoff', $1) RETURNING id`, [users.alex])).rows[0].id;
  for (const who of PRE) await pool.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, $3, 'game')`, [couch, users[who], who === "alex" ? "owner" : "member"]);
  for (const who of PRE) {
    const me = await signIn({ user: preName(who), pass: fixture.PASSWORD });
    const r = await me.call("PUT", "/api/me/profile", { hubCouch: couch, ...(who === "alex" ? { hideSportsScores: false } : {}) });
    if (r.status !== 200) throw new Error(`${who}'s profile: ${short(r)}`);
  }
  return { couch, league, event, ev, password: fixture.PASSWORD, headers: {}, events: { EJ: event }, games: {}, people: Object.fromEntries(PRE.map((p) => [p, preName(p)])) };
}
/** The kickoff, faked: the event's stored start a minute ago (`lock`), or back to ESPN's (`unlock`). */
async function lock(pool, league, event, on) {
  const ev = await eventOf(league, event);
  await moveStart(pool, league, event, on ? new Date(Date.now() - 60_000) : new Date(ev.kickoff));
  return on ? "locked (stored start a minute ago)" : `unlocked (stored start ${ev.kickoff})`;
}

/**
 * The hourly sports job's part for this world (matchup.ts refreshSportsEvents: the finals kept, then the pushes at a game's final and
 * Squares' pays while it's on), limited to the world's own games: never the job whole, which would tell every game in the database.
 * Run with the push key blank (the bell keeps each line; no device is pushed): `job` refuses otherwise.
 */
async function job(w) {
  if (process.env.VAPID_PRIVATE_KEY) throw new Error("job: run with VAPID_PRIVATE_KEY= (blank), so nothing is pushed");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
  const { pushSportsFinals, pushSquaresPays, pushCallsSettled } = jiti("../../src/lib/server/sports/game-pushes.ts");
  const { pool: appPool } = jiti("../../src/lib/server/db.ts");
  const { storeEvents } = jiti("../../src/lib/server/sports/matchup.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  const { easternDay } = jiti("../../src/lib/game/tv-listings.ts");
  const games = Object.values(w.games ?? {});
  const only = [...new Set(games.map((g) => g.leagueId))];
  const seasons = [...new Set(games.map((g) => g.seasonId))];
  try {
    // The event's day read from ESPN's scoreboard and kept (its score, its quarters), as the job keeps every linked game's.
    const espn = sportsProviders().find((p) => p.id === "espn");
    const day = easternDay(new Date(w.ev.kickoff));
    const stored = await storeEvents("espn", w.league, (await espn.eventsOn(w.league, day)).filter((e) => e.id === String(w.event)));
    if (!stored) throw new Error(`job: ${w.event} wasn't on ESPN's scoreboard for ${day}`);
    const finals = await saveFinals({ seasons });
    const told = await pushSportsFinals({ only });
    const pays = await pushSquaresPays({ only });
    // A call that came true before the final (an Over past its line, a period's winner): the settled-early push (the NHL test).
    const settled = await pushCallsSettled({ only });
    return { stored, finals, told, pays, settled };
  } finally {
    await appPool.end().catch(() => {});
  }
}

/** The couch's games on the world's event, read back into `w.games` by kind (a world whose games were made through the screens). */
async function collect(pool, w) {
  // The couch's games as the app lists them (alex's read), those on this event or its slate.
  const me = await signIn({ user: w.people.alex, pass: w.password });
  const list = (await me.call("GET", `/api/couches/${w.couch}/games`)).body;
  const rows = (list?.games ?? list?.leagues ?? []).filter((g) => g.seasonId).map((g) => ({ id: g.leagueId ?? g.id, name: g.name ?? "", season_id: g.seasonId }));
  // `ask`: the matchup's own question made a game (alex's Yes on "More than 6 goals?", the couch's total on the matchup: the NHL test).
  const kinds = [["callIt", /call it|who wins/i], ["ask", /^(more|fewer) than .*\?/i], ["total", /total|over/i], ["squares", /squares/i], ["few", /pick a few|few/i], ["draft", /draft/i], ["pickem", /pick.?em|^week \d+ picks/i]];
  const games = {};
  w.notes = (w.notes ?? []).filter((x) => !x.startsWith("collect: "));
  for (const r of rows) {
    const k = kinds.find(([key, re]) => !games[key] && re.test(r.name));
    if (k) games[k[0]] = { leagueId: r.id, seasonId: r.season_id, name: r.name, event: w.event };
    else (w.notes ??= []).push(`collect: ${r.name} (${r.id}) not sorted`);
  }
  if (games.pickem) games.week = games.pickem;
  return { ...w, games };
}

async function down(pool) {
  await fixture.down(pool);
  await preDown(pool);
}

async function status(league, event) {
  const r = await fetch(`${BASE}/api/sports/live/site/apis/site/v2/sports/${league}/summary?event=${event}`).catch(() => null);
  if (!r || !r.ok) return eventOf(league, event);
  const j = await r.json();
  const c = j.header?.competitions?.[0];
  if (!c) return eventOf(league, event);
  return { state: c.status.type.state, detail: c.status.type.shortDetail, period: c.status.period, clock: c.status.displayClock, score: c.competitors.map((x) => `${x.team.abbreviation} ${x.score ?? "-"}`).join(" ") };
}

module.exports = { up, collect, down, status, eventOf, moveStart, setKeptAside, beforeKickoff, pickFew, preUp, preDown, lock, job };

if (require.main === module) {
  const { Pool } = require("pg");
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
  (async () => {
    const pool = new Pool({ connectionString: DB });
    try {
      if (args[0] === "status") return console.log(JSON.stringify(await status(arg("league", "football/nfl"), arg("event", arg("real", "")))));
      if (args[0] === "down") return await down(pool);
      if (args[0] === "pre-down") return await preDown(pool);
      // job [--world=.ui-atlas/real-game/world.json]: the sports job's finals and pushes for the world's games alone (VAPID_PRIVATE_KEY= blank).
      if (args[0] === "job") return console.log(JSON.stringify(await job(JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/real-game/world.json"), "utf8")))));
      if (args[0] === "lock" || args[0] === "unlock") return console.log(await lock(pool, arg("league", "football/nfl"), arg("event", ""), args[0] === "lock"));
      if (args[0] === "pre-up") {
        const w = await preUp(pool, { event: arg("event", ""), league: arg("league", "football/nfl") });
        const out = arg("out", ".ui-atlas/real-game/pre.json");
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(w, null, 2));
        return console.log(JSON.stringify(w));
      }
      // pick-few --alex="A,B,C" --sam="D,E,F": Pick a few's picks by name, as if before kickoff (the world's file says which game).
      if (args[0] === "pick-few") {
        const w = JSON.parse(fs.readFileSync(arg("out", ".ui-atlas/real-game/world.json"), "utf8"));
        const names = Object.fromEntries(["alex", "sam"].map((p) => [p, arg(p, "").split(",").filter(Boolean)]).filter(([, n]) => n.length));
        return console.log(JSON.stringify(await pickFew(pool, w, names)));
      }
      // couch --event=<a game still to come>: the couch alone, no games (they're made through the screens: real-pre-kickoff-shots.js
      // --pre=<this world>); `collect` then writes the couch's games into the world, as `up` would have.
      if (args[0] === "collect") {
        const file = arg("out", ".ui-atlas/real-game/world.json");
        const w = await collect(pool, JSON.parse(fs.readFileSync(file, "utf8")));
        fs.writeFileSync(file, JSON.stringify(w, null, 2));
        return console.log(JSON.stringify(w.games, null, 2));
      }
      const w = await up(pool, { event: arg("event", arg("real", "")), league: arg("league", "football/nfl"), couchOnly: args[0] === "couch", add: args.includes("--add") });
      const out = arg("out", ".ui-atlas/real-game/world.json");
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(w, null, 2));
      console.log(JSON.stringify(w, null, 2));
    } finally {
      await pool.end();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
