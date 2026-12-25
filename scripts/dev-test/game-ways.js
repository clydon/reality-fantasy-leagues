// What a check does in a game, by the game alone: join it, start its draft, pick, run its waivers, read how it stands. Each goes through the
// app's own routes, the ones its screens call, which ask for the show and the couch as well; this looks those up. (They replace the older
// design's routes by a game's id, gone with it in December 2026.)
//
//   const Ways = require("./game-ways");
//   const r = await Ways.startDraft(as.alex, leagueId);        as.alex: browser.js api()'s, or anything with call(method, url, body)
//
// Each resolves { status, body }, never throwing on a refusal: body is the game's state after it when it worked (as the database has it), the
// refusal's when it didn't. A game's id can be given inside an address ("/api/leagues/<id>"). Needs the dev server on this folder's
// database (.env.local); reads the database, writes only through the app.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Client } = require("pg");

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const idOf = (game) => UUID.exec(String(game))?.[0] ?? null;

/** One read of the database, its connection its own, so a check needn't hand one over or close it. */
async function read(sql, params) {
  const c = new Client({ connectionString: process.env.AUTH_DATABASE_URL });
  await c.connect();
  try {
    return (await c.query(sql, params)).rows;
  } finally {
    await c.end();
  }
}

/** The show and the couch a game is on. */
async function whereIs(game) {
  const [row] = await read(
    `SELECT l.id, l.couch_id AS couch, l.join_code AS code, ss.id AS season FROM leagues l
       LEFT JOIN shows s ON s.slug = l.settings->>'showId' LEFT JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.id = $1`,
    [idOf(game)]
  );
  if (!row) throw new Error(`no game ${game}`);
  return row;
}

/** The couch, as an address asks for it: nothing for a game on none. */
const of = (w) => (w.couch ? `?couch=${w.couch}` : "");

/** The game as the database has it now. */
const stateOf = async (game) => (await read("SELECT state FROM leagues WHERE id = $1", [idOf(game)]))[0].state;
/** A route's answer, with the game's state in its place when it worked. */
const after = async (r, game) => (r.status === 200 ? { status: 200, body: await stateOf(game) } : r);

/** The game as every read has it (league-read.ts): the database's, with what's never kept there stamped on: air times, a card or a twist once it's
 *  out, a sport's finals. */
async function readyState(game) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  return jiti("../../src/lib/server/league-read.ts").readyLeague(idOf(game), await stateOf(game));
}

/** `me` opens the game's show, as their phone does (its read makes a step that was waiting for one), then the game as read, and their own mark on it. */
async function look(me, game) {
  const w = await whereIs(game);
  const r = await me.call("GET", `/api/seasons/${w.season}/games${of(w)}`);
  if (r.status !== 200) return r;
  const [m] = await read(`SELECT m.player_id, m.results_seen_through FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [w.id, me.user ?? null]);
  return { status: 200, body: { state: await readyState(game), membership: m ? { playerId: m.player_id, resultsSeenThrough: m.results_seen_through } : null } };
}

const draft = async (me, game, body) => {
  const w = await whereIs(game);
  return after(await me.call("POST", `/api/seasons/${w.season}/draft`, { leagueId: w.id, ...body }), game);
};
const startDraft = (me, game) => draft(me, game, { action: "start" });
const pick = (me, game, castawayId) => draft(me, game, { action: "pick", castawayId });
/** Locks a blind sheet in, `me`'s own or (whoever runs the game) `playerId`'s. */
const lock = (me, game, { playerId, castawayIds }) => draft(me, game, { action: "lock", playerId, castawayIds });
const unlock = (me, game, playerId) => draft(me, game, { action: "unlock", playerId });

const waivers = async (me, game, body) => {
  const w = await whereIs(game);
  return after(await me.call("POST", `/api/seasons/${w.season}/backstage/waivers${of(w)}`, { leagueId: w.id, ...body }), game);
};
const runWaivers = (me, game) => waivers(me, game, { action: "run" });
const undoWaivers = (me, game) => waivers(me, game, { action: "undo" });
/** Opens a window, or changes it; `swaps: null` turns it off. */
const openWindow = (me, game, body) => waivers(me, game, { action: "window", ...body });

/** Your week's waivers in a game, as the Waivers page has them (GET /api/seasons/[id]/waivers): { week, hidden, pairs }, `hidden` until you've
 *  revealed the week's episode, `pairs` your own picks. */
async function week(me, game) {
  const w = await whereIs(game);
  const r = await me.call("GET", `/api/seasons/${w.season}/waivers${of(w)}`);
  if (r.status !== 200) return r;
  const mine = (r.body.games ?? []).find((g) => g.leagueId === w.id) ?? null;
  return { status: 200, body: { week: mine, hidden: mine?.revealFirst != null, pairs: (mine?.spots ?? []).flatMap((s) => s.addIds.map((addId) => ({ addId, dropId: s.dropId }))) } };
}
/** Somebody new for each of `me`'s who's out (a show's game: StateLogic.AsYouGoLogic), the best one free first, as a tap on a face does it. How many are in, how
 *  many wait for somebody who goes first, and the last refusal. */
async function replaceAll(me, game) {
  const w = await whereIs(game);
  const r = await me.call("GET", `/api/seasons/${w.season}/waivers${of(w)}`);
  const turn = (r.body.games ?? []).find((g) => g.leagueId === w.id)?.turn;
  const done = { in: 0, waits: 0, refused: null };
  if (!turn?.open) return done;
  const picked = new Set();
  for (const p of turn.places.filter((x) => !x.now && !x.asked && !x.swap)) {
    for (const f of turn.free) {
      if (picked.has(f.id)) continue;
      const x = await me.call("POST", `/api/leagues/${w.id}/replace`, { drop: p.out.id, add: f.id });
      if (x.status !== 200) {
        done.refused = x;
        continue;
      }
      picked.add(f.id);
      done[p.first.length ? "waits" : "in"]++;
      break;
    }
  }
  return done;
}
/** A seat's claim for the latest week, as it's kept. */
const claimOf = async (game, playerId) => (await read("SELECT pairs FROM waiver_claims WHERE league_id = $1 AND player_id = $2 ORDER BY updated_at DESC LIMIT 1", [idOf(game), playerId]))[0]?.pairs ?? [];

/** Joins a game by its id or its code, onto its couch first where they aren't on it: from the next episode where it's under way, or from `start` with
 *  `team` (a late join that catches up). */
async function join(me, { game, code, start: asked = null, team: picked = null }) {
  const id = idOf(game) ?? (await read("SELECT id FROM leagues WHERE join_code = $1", [String(code).toUpperCase()]))[0]?.id;
  if (!id) return { status: 404, body: { error: "No game with that code" } };
  const w = await whereIs(id);
  const on = await me.call("POST", "/api/couches/join", { code: w.code });
  if (on.status !== 200) return on;
  const url = `/api/couches/${w.couch}/games/${id}`;
  const opts = await me.call("GET", url);
  if (opts.status !== 200) return opts;
  // Under way, a start and (where a team is picked as you join) the first who are free.
  const start = asked ?? opts.body.starts?.live ?? null;
  const from = start === null ? opts : await me.call("GET", `${url}?start=${start}`);
  if (from.status !== 200) return from;
  const team = picked ?? (from.body.pool ?? []).slice(0, from.body.team ?? 0).map((x) => x.id);
  return after(await me.call("POST", url, { action: "join", start, team }), id);
}
/** Leaves one game. */
async function leave(me, game) {
  const w = await whereIs(game);
  return me.call("POST", `/api/seasons/${w.season}/leave?couch=${w.couch}&league=${w.id}`, {});
}
/** Reveals episode `n` in every game they play on the show. */
async function reveal(me, game, n) {
  const w = await whereIs(game);
  return me.call("POST", `/api/seasons/${w.season}/reveal`, { episode: n, couch: w.couch });
}
/** Says `text` in the couch's chat about the game's show: { message }. */
async function say(me, game, text) {
  const w = await whereIs(game);
  return me.call("POST", `/api/seasons/${w.season}/chat${of(w)}`, { text });
}

module.exports = { whereIs, stateOf, readyState, look, startDraft, pick, lock, unlock, runWaivers, undoWaivers, openWindow, week, replaceAll, claimOf, join, leave, reveal, say };
