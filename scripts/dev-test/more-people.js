// More people in every game of game-types-world.js's couch (lane 7 part 18; the user, 2026-12-22: the app is tested alone, with computer
// players, with a few, with twelve, then with a crowd): each witness game's four seats become `people` (12 by default), whatever kind of
// game it is, so any view that lists or draws the people in a game can be looked at with twelve beside its frame with four.
//
// A new seat plays as one of the four did, a different one each episode (its picks, calls, answers, bingo card), so nobody's season is a
// copy; a lineup is dealt afresh from its own team, turned round a place each episode. A game whose castaways are one owner's each is made
// shared (a cast of 18 can't make twelve teams of three). Names are of every length a couch has ("Jo", "Christopher"), and most wear the
// app's own animal, as real people do.
//
//   node scripts/dev-test/game-types-world.js up --state=mid --pairwise --pools --predict --real --people=12
//   const m = require("./more-people"); await m.add(pool, world, { people: 12 });   // world: game-types-world.js up's
//
// `--people=1` (lane 7 part 19): alex alone, on a couch of one, in every game Start a game offers one person (start-gallery's couchProblem:
// no head to head, weeks won, knockouts, teams or secret roles, and a draft only where castaways are shared); a game that needs two is
// taken away. The others' accounts go, so nothing of theirs is left on any view.
//
// zt_nd rows only, on a local database: the users go with new-fixture.js's down (their usernames start zt_nd_), as the games do.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
const crypto = require("crypto");
const S = require("../../src/lib/game/state-logic.js");
const nf = require("./new-fixture");

const NAMES = ["Christopher", "Priya", "Jo", "Maximilian", "Dana", "Theo", "Nina", "Omar", "Beatriz", "Lee", "Harriet", "Kwame"];
const uid = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const FOUR = ["alex", "riley", "jordan", "sam"];

/** `v` with every seat's own part given to the new seats too: `from(k, episode)` says whose part new seat k takes. */
function widen(v, seats, from, episode = null) {
  if (Array.isArray(v)) {
    const at = v.map((x) => widen(x, seats, from, episode));
    // A list of seats (a castaway's owners, a draft's order): the new seats whose source is in it.
    if (v.some((x) => typeof x === "string" && seats.had.has(x))) return [...at, ...seats.added.filter((id, k) => v.includes(from(k, episode)))];
    // A list of each seat's things (picks, bets' answers, the draft's log).
    const more = [];
    v.forEach((x, i) => {
      if (!x || typeof x !== "object" || !seats.had.has(x.playerId)) return;
      seats.added.forEach((id, k) => from(k, episode) === x.playerId && more.push({ ...structuredClone(at[i]), playerId: id }));
    });
    return [...at, ...more];
  }
  if (!v || typeof v !== "object") return v;
  const n = Number.isInteger(v.number) && ("scoringEvents" in v || "lineups" in v || "id" in v) ? v.number : episode;
  const out = {};
  for (const [key, x] of Object.entries(v)) out[key] = widen(x, seats, from, n);
  if (Object.keys(v).some((key) => seats.had.has(key))) seats.added.forEach((id, k) => from(k, n) in v && (out[id] = structuredClone(out[from(k, n)])));
  return out;
}

/** One game's state with the new seats in it. */
function seated(state, names) {
  const four = state.players.filter((p) => !p.automated).map((p) => p.id);
  const added = names.map(() => crypto.randomUUID());
  const seats = { had: new Set(four), added };
  // Its team is one of the four's; its nights are someone else's each episode.
  const from = (k, n) => four[(k + (n ?? 0) * (1 + (k % 3))) % four.length];
  const team = (k) => four[k % four.length];
  const { players, ...rest } = state;
  const out = { ...widen(rest, seats, from), players: [...players, ...names.map((name, k) => ({ ...structuredClone(players.find((p) => p.id === team(k))), id: added[k], name, color: ["#4aa3a2", "#c2a13e", "#7b8ad6", "#cf6a5b", "#6bb36b", "#b58bd1", "#d98a3a", "#5fa7d1"][k % 8] }))] };
  // Who's on each new team: the seat it copies, whatever the walk above gave it.
  state.castaways.forEach((c, i) => (out.castaways[i].ownerIds = [...(c.ownerIds ?? []), ...added.filter((_, k) => (c.ownerIds ?? []).includes(team(k)))]));
  const game = S.gameOf(state);
  if (game.get?.own === "exclusive" || !game.get?.own) {
    const spec = { ...game, get: { ...game.get, own: "shared", ...(game.get?.by === "draft" ? {} : {}) } };
    const tried = structuredClone(out);
    if (game.get?.by && game.get.by !== "none" && !S.setGame(tried, spec, {}).length) Object.assign(out, { settings: tried.settings });
  }
  // A draft made before the season is made still: its picks are the log's.
  if (state.draftPicksMade && Array.isArray(out.draftLog)) out.draftPicksMade = Math.max(state.draftPicksMade, out.draftLog.length);
  // Lineups: from its own team as it stood that night, a different start each episode.
  const pieces = S.piecesOf(state);
  if (pieces.hasActiveRoster) {
    const epOf = new Map(state.episodes.map((e) => [e.id, e.number]));
    const stands = (c, n) => c.status !== "eliminated" || (epOf.get(c.exitEpisodeId) ?? 99) >= n;
    for (const ep of out.episodes)
      added.forEach((id, k) => {
        const had = ep.lineups?.[id];
        if (!had) return;
        const mine = state.castaways.filter((c) => (c.ownerIds ?? []).includes(team(k)) && stands(c, ep.number)).map((c) => c.id);
        const slots = Math.max(...four.map((p) => ep.lineups[p]?.length ?? 0));
        const at = (ep.number * (1 + (k % 2)) + k) % Math.max(1, mine.length);
        ep.lineups[id] = [...mine.slice(at), ...mine.slice(0, at)].slice(0, slots);
        if (ep.captains) ep.captains[id] = ep.lineups[id][k % Math.max(1, ep.lineups[id].length)];
      });
  }
  return { state: out, added, from };
}

/** Everyone in every game of the world; returns the new people by name. */
async function add(pool, world, { people = 12 } = {}) {
  const names = NAMES.slice(0, Math.max(0, people - FOUR.length));
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(nf.PASSWORD);
  const users = {};
  const through = world.through;
  for (const [k, name] of names.entries()) {
    const id = uid();
    const username = nf.username(name.toLowerCase());
    users[name] = id;
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [id, name, `${username}@example.invalid`, username]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [uid(), id, hash]);
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [world.couchId, id]);
    // One more of them an episode behind, as sam is two.
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [id, world.seasonId, k === 4 ? Math.max(0, through - 1) : through]);
  }
  const of4 = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username = ANY($1::text[])`, [FOUR.map(nf.username)])).rows.map((r) => [r.username.replace(/^zt_nd_/, ""), r.id]));
  for (const [w, leagueId] of Object.entries(world.leagues)) {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
    if (!rows.length) continue;
    const { state, added, from } = seated(rows[0].state, names);
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, JSON.stringify(state)]);
    for (const [k, name] of names.entries())
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [leagueId, users[name], added[k], k === 4 ? Math.max(0, through - 1) : through]);
    const { rows: answers } = await pool.query("SELECT player_id, question, episode, answer, late, changes FROM game_answers WHERE league_id = $1", [leagueId]);
    for (const a of answers)
      for (const [k, id] of added.entries())
        if (from(k, a.episode) === a.player_id) await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8) ON CONFLICT DO NOTHING", [leagueId, id, a.question, a.episode, JSON.stringify(a.answer), users[names[k]], a.late, a.changes]);
    if (w === "W11") world.bingo = true;
  }
  // The show's calls, what each says happened, and bingo cards: the couch's, a different one of the four's each episode.
  const src = (k, n) => of4[FOUR[(k + n * (1 + (k % 3))) % FOUR.length]];
  for (const [k, name] of names.entries()) {
    const me = users[name];
    for (let n = 1; n <= through + 1; n++) {
      const whose = [src(k, n), world.seasonId, n, me];
      await pool.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) SELECT $4, season_id, episode, question, answer FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3 ON CONFLICT DO NOTHING", whose);
      await pool.query("INSERT INTO episode_call_says (user_id, season_id, episode, question, happened) SELECT $4, season_id, episode, question, happened FROM episode_call_says WHERE user_id = $1 AND season_id = $2 AND episode = $3 ON CONFLICT DO NOTHING", whose);
      const { rows: card } = await pool.query("INSERT INTO bingo_cards (user_id, season_id, episode, squares) SELECT $4, season_id, episode, squares FROM bingo_cards WHERE user_id = $1 AND season_id = $2 AND episode = $3 ON CONFLICT DO NOTHING RETURNING id", whose);
      if (card[0]) await pool.query("INSERT INTO bingo_marks (card_id, square) SELECT $1, m.square FROM bingo_marks m JOIN bingo_cards c ON c.id = m.card_id WHERE c.user_id = $2 AND c.season_id = $3 AND c.episode = $4 ON CONFLICT DO NOTHING", [card[0].id, src(k, n), world.seasonId, n]);
    }
  }
  await require("./real-pictures").looks(pool, "zt_nd_");
  return users;
}

/** `v` with nothing of `gone`'s in it: their rows in a list, their ids in one, their part of an object. */
function without(v, gone) {
  if (Array.isArray(v)) return v.filter((x) => !(typeof x === "string" ? gone.has(x) : x && typeof x === "object" && gone.has(x.playerId))).map((x) => without(x, gone));
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => !gone.has(k)).map(([k, x]) => [k, without(x, gone)]));
}

/** Whether one person can play it, by Start a game's own rule (its changes' `needCouch`, and a draft nobody shares made shared below). */
function forOne(g) {
  return !g.stages && !["matchups", "categories", "weeks"].includes(g.rank?.by) && !g.rank?.cut && !g.rank?.teams && !g.score?.roles && !g.score?.twist;
}

/** alex alone in every game one person can play; the rest taken away. Returns the witnesses left. */
async function alone(pool, world) {
  const me = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [nf.username("alex")])).rows[0].id;
  const kept = [];
  for (const [w, leagueId] of Object.entries(world.leagues)) {
    const { rows } = await pool.query("SELECT l.state, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 WHERE l.id = $1", [leagueId, me]);
    const state = rows[0]?.state;
    const game = state && S.gameOf(state);
    if (!state || !forOne(game)) {
      await pool.query("DELETE FROM leagues WHERE id = $1", [leagueId]);
      delete world.leagues[w];
      continue;
    }
    const mine = rows[0].player_id;
    const gone = new Set(state.players.map((p) => p.id).filter((id) => id !== mine));
    const out = without({ ...state, players: [] }, gone);
    out.players = state.players.filter((p) => p.id === mine);
    if ((game.get?.by === "draft" && game.get.own !== "shared") || game.score?.bounty) {
      // (A bounty is taken from someone: none alone.)
      const score = { ...game.score, bounty: undefined };
      const get = game.get?.by === "draft" ? { ...game.get, own: "shared", order: "blind", budget: game.rank?.by === "worth" ? { ...game.get.budget, fallback: undefined } : undefined } : game.get;
      let problems = S.setGame(out, { ...game, get, score }, {});
      // (An Outlast's or a market's waivers are for castaways that come free: none do in a shared draft.)
      if (problems.some((p) => /waivers/.test(p.at))) problems = S.setGame(out, { ...game, get, score, extras: { ...game.extras, waivers: undefined } }, {});
      if (problems.length) throw new Error(`${w} shared: ${JSON.stringify(problems)}`);
      out.blindDraft = { lockedPlayerIds: [mine], revealedAt: new Date(Date.now() - 90 * 86400000).toISOString() };
    }
    // (A question of what most of you say needs three: Start a game never offers it to one.)
    const asked = S.gameOf(out).ask ?? [];
    if (asked.some((q) => q.settle?.by === "players") && asked.length > 1) S.setGame(out, { ...S.gameOf(out), ask: asked.filter((q) => q.settle?.by !== "players") }, {});
    if (Array.isArray(out.draftLog)) out.draftLog.forEach((e, i) => (e.n = i + 1));
    if (state.draftPicksMade) out.draftPicksMade = out.draftLog?.length || state.draftPicksMade;
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, JSON.stringify(out)]);
    kept.push(w);
  }
  // Any other game of the couch's (the world's extra one), and what the bell kept of the others.
  await pool.query("DELETE FROM leagues WHERE id <> ALL($1::uuid[]) AND id IN (SELECT league_id FROM league_memberships WHERE user_id = $2)", [Object.values(world.leagues), me]);
  await pool.query("DELETE FROM notifications WHERE user_id = $1", [me]);
  // The couch is hers alone; nobody else's calls, cards, answers or chat are left (their rows go with their accounts).
  await pool.query("DELETE FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id <> $2", [Object.values(world.leagues), me]);
  for (const [, leagueId] of Object.entries(world.leagues)) await pool.query("DELETE FROM game_answers a WHERE a.league_id = $1 AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = a.league_id AND m.player_id = a.player_id)", [leagueId]);
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt_nd_%' AND id <> $1`, [me]);
  return kept;
}

module.exports = { add, alone, seated, without, NAMES };
