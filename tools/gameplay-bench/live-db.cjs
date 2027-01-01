// Materializes a runtime case into the LOCAL dev database as zt-gb- rows, so the bench's frames read the REAL API
// routes (docs/PLAN-GAMEPLAY-SCENARIO-EXPLORER.md §3.4). The runtime stays the source of definitions and traces;
// this module only writes its current state where the app reads it, and reads back what real writes did.
//
// Contract (from the route sweep, 2026-11-12): a league joins its season through settings.showId = shows.slug and
// settings.wikiSeason = season_number; every read restamps state.episodes[].airsAt from the season schedule, so air
// times go in season_episodes.air_at (source 'admin'), shifted so the scenario clock maps to the server's now (no route
// takes an injected clock); spoiler marks are league_memberships.results_seen_through + show_follows.seen_through
// (+ lateJoin in own-pace state); answers are game_answers rows. Every row is keyed on a zt-gb-<key> slug or a
// <name>_ztgb<key><n> username (a person's own initial on faces), so down() can only remove what up() made. Refuses any database but a local one or the preview service's own (allowed, below).
//
// A sports case (a context of kind 'sport': explorer/runtime-sports.cjs; added 2026-11-14): the server never reads a stat line from
// a saved league. It rebuilds them on every read (src/lib/server/sports/score.ts leagueGames, stampStats) from each episode's
// linked game (season_events) and that game's kept final (sports_events.lines, people), in the league's people by name through the
// season's cast (season_cast.provider_ids, its position season_cast.role). So such a case writes: a show of kind 'sport', set up
// (so the Players tab never asks a provider to fill its roster); its cast with each one's position and provider id; a linked game
// an episode, starting at the episode's air time; each game's row, final with its box score once the event is released (a
// correction is the row written again, its lines_at new: the server's stamp is cached on it); and the league as the server saves
// one, without the stamped keys (Sports.saved). Its provider is 'zt-gb', which no real provider answers to, so no job ever asks
// ESPN about a zt game (finals.ts, stats.ts and cast.ts each skip a row whose provider they don't have); its event ids are
// zt-gb-<key>-c<n>-e<episode>, and sports_events is shared (no cascade), so down() removes them by that prefix.
// A lock by the day or the week (core-runtime-34) needs nothing more written: the server works each episode's lock out from the
// linked games' starts (air-times.ts stampSportLocks). But a day and a week are the real calendar's, and the starts are written
// moved by `shiftMs`: whoever compares must have the runtime read its locks on the same calendar first (the session's
// calendar(shiftMs): explorer/runtime-sports.cjs lockTimes), as the campaign's API tier, the bench's session and the sports
// check do.
// A field's final (golf's, a race weekend's: 2026-11-14, points by place) is its lines with each one's place in them and its
// standings in sports_events.shape ({ kind: 'field', event, standings }), as the app keeps one (src/lib/sports/final.ts).
// A game called off and a week in progress (core-runtime-40): a game called off is its row over without a final (state 'post', final
// false, `called` 'postponed' or 'canceled'), as a provider's is (src/lib/server/sports/finals.ts; air-times.ts PLAYED); a slate's
// week in progress has each game final so far written final with its box score (the runtime's fact holds them while the week is
// unavailable), the rest still to play or being played, so the server leaves the week out until each is over (score.ts done).
// Not written (a gap each, as the runtime's): a team game's sides and score, a card's bouts (shape null).
// Nor the Players tab's stat tables (game_lines: the season's stats fill, from a provider's box score in its own columns).
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env.local'), quiet: true });
const crypto = require('crypto');
// The spec and the engine (a game's card: its choices filed where the server reads them).
const G = require('../../src/lib/game/game-spec'), S = require('../../src/lib/game/state-logic.js');
const PASSWORD = 'zt-pass-12345';
// Where it may write (docs/PLAN-preview-release.md, step 5): a local database (this checkout's by default, or a worktree's when a case
// renders in that worktree's app); or, on the preview service (PREVIEW_SERVICE=1), a database that says it's a preview database
// (app_settings 'preview_database' true: scripts/preview-database.js mark). Never one of the app's, by its host
// (APP_DATABASE_HOSTS, set on the service), whatever the flag says.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const hostOf = url => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };
function allowed(url, env = process.env) {
  const app = (env.APP_DATABASE_HOSTS || '').split(',').map(h => h.trim().toLowerCase()).filter(Boolean);
  if (app.includes(hostOf(url))) throw Error("Bench live mode never writes to the app's database");
  // Local by its host alone (step 13's review: "@localhost:" in a password or a query string isn't a local database).
  if (LOCAL_HOSTS.has(hostOf(url))) return 'local';
  if (env.PREVIEW_SERVICE === '1') return 'service';
  throw Error("Bench live mode writes to a local database only, or the preview service's own");
}
/** A preview service's database says it's one (a row the app's database never has). */
async function marked(db) {
  const { rows } = await db.query(`SELECT value FROM app_settings WHERE key = 'preview_database'`);
  if (rows[0]?.value !== true) throw Error("Bench live mode writes only to a database marked as a preview database (this one isn't)");
}
const pools = new Map(), checkedUrls = new Set();
function pool(url = process.env.AUTH_DATABASE_URL || '') {
  allowed(url);
  if (!pools.has(url)) { const { Pool } = require('pg'); pools.set(url, new Pool({ connectionString: url, max: 4 })); }
  return pools.get(url);
}
/** The pool, once a service's database has said it's a preview database (asked once per database). */
async function checked(url = process.env.AUTH_DATABASE_URL || '') {
  const db = pool(url);
  if (allowed(url) === 'service' && !checkedUrls.has(url)) { await marked(db); checkedUrls.add(url); }
  return db;
}
const keyOf = () => crypto.randomBytes(4).toString('hex');
/** A trivia question's id in one copy: a UUID from the copy's key and the world's own id for it (each copy files its rounds apart). */
const triviaId = (key, id) => { const h = crypto.createHash('sha256').update(key + '|' + id).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const J = { object: v => v !== null && typeof v === 'object' && !Array.isArray(v) };
const slugOf = (key, ...parts) => ['zt-gb', key, ...parts].join('-');
const usernameOf = (key, i, name) => ((name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'p') + '_ztgb' + key + i;
const released = e => ['partial', 'final', 'corrected', 'postponed', 'cancelled'].includes(e.resultStatus);
/** A game called off as the server keeps it (sports_events.called: 'canceled', the provider's spelling), or null. */
const calledOf = v => (v === 'postponed' ? 'postponed' : v === 'cancelled' ? 'canceled' : null);
/** The provider a zt sports game is linked under (nobody's: see the header). */
const PROVIDER = 'zt-gb';
const isSport = world => world.context.kind === 'sport';

/** The DB copy of a runtime game state: the same state, tied to its zt season (a sport's, as it's saved: no stamped line). */
function stateFor(state, season, shiftMs = 0) {
  const copy = season.sport ? require('./explorer/runtime-sports.cjs').saved(state) : JSON.parse(JSON.stringify(state));
  copy.settings.showId = season.slug; copy.settings.wikiSeason = season.number;
  // Mid-season waivers: every moment of their weeks (opened, process and close times, the run's) shifted as the schedule is, so the
  // server's clock reads them where the runtime's did (a week's times are worked out from when it opened and the next air time).
  const shift = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? new Date(Date.parse(v) + shiftMs).toISOString() : v && typeof v === 'object' ? (Array.isArray(v) ? v.map(shift) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shift(x)]))) : v;
  if (shiftMs && copy.midSeason?.waivers) copy.midSeason.waivers = shift(copy.midSeason.waivers);
  // A lineup that locks at each game's start keeps each set with its time (ep.lineupsAt): shifted too, so the server reads which
  // lineup was in force at each game's (shifted) start as the runtime did. (The epoch entry a log starts with stays the epoch.)
  if (shiftMs) for (const ep of copy.episodes || []) if (ep.lineupsAt) ep.lineupsAt = Object.fromEntries(Object.entries(ep.lineupsAt).map(([pid, log]) => [pid, log.map(x => (Date.parse(x.at) === 0 ? x : { ...x, at: new Date(Date.parse(x.at) + shiftMs).toISOString() }))]));
  return copy;
}

/** Create identity rows for a case. `snap` is runtime session.snapshot(); `document` its input. `opts.users`: another case's people
 *  (its ids.users), reused rather than made again, so several copies of a game (a live preview's moments, live.cjs) share one set of
 *  people and one sign-in; that case removes them (down this one first). `opts.password`: theirs, instead of the bench's PASSWORD. */
async function up(snap, document, dbUrl, onLease, opts = {}) {
  const db = await checked(dbUrl || undefined), key = keyOf(), one = async (sql, params) => (await db.query(sql, params)).rows[0];
  const { hashPassword } = await import('better-auth/crypto');
  // `opts.password`: the case's people sign in with one of its own (a live preview's: live.cjs), not the bench's shared one.
  const hash = opts.users ? null : await hashPassword(opts.password || PASSWORD);
  const ids = { key, db: dbUrl || null, users: {}, seasons: {}, leagues: {}, couchId: null, groups: {} };
  if (onLease) onLease(key);
  try {
    if (opts.users) Object.assign(ids.users, opts.users);
    for (const [i, p] of snap.people.entries()) {
      if (ids.users[p.id]) continue;
      const id = crypto.randomUUID().replace(/-/g, ''), username = usernameOf(key, i + 1, p.name);
      // Sign-in needs the zt_ username; faces and names in the app read the display name, so it is the person's own.
      await db.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $2, now(), now())`, [id, p.name, username + '@example.invalid', username]);
      await db.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
      ids.users[p.id] = { id, username };
      // Account settings' "Sports scores too" (a person's hidesScores: the guard goes by their mark on a sport's season).
      if (p.hidesScores) await db.query(`INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, true) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = true`, [id]);
    }
    const owner = ids.users[snap.people[0].id].id;
    ids.couchId = (await one(`INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id`, ['ZT Bench ' + key, owner])).id;
    for (const [i, p] of snap.people.entries()) await db.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, $3, 'couch')`, [ids.couchId, ids.users[p.id].id, i ? 'member' : 'owner']);
    for (const [ci, [contextId, world]] of Object.entries(snap.contexts).entries()) {
      const slug = slugOf(key, ci + 1), format = world.context.format?.id || 'survivor';
      // (A sport's show as a league's is once a game is made on it: sports/matchup.ts leagueShow's words, make-game.ts's set_up_at.)
      const sport = isSport(world);
      // A dressed world (explorer/dress.cjs: a real season's people) wears its show's real name, season and art too.
      const dress = world.context.dress || null, number = dress?.number || 1;
      const show = (await one(`INSERT INTO shows (slug, name, format, created_by${sport ? ', kind, castaway_term, tribe_term, episode_term, set_up_at' : ''}) VALUES ($1, $2, $3, $4${sport ? ", 'sport', 'Player', 'Team', 'Game', now()" : ''}) RETURNING id`, [slug, dress?.name || 'ZT Bench ' + (world.context.label || contextId), format, owner])).id;
      const season = (await one(`INSERT INTO show_seasons (show_id, season_number, name, status, air_tz, episode_count, episode_minutes, cast_approved_at) VALUES ($1, $2, $3, 'airing', 'America/New_York', $4, 60, now()) RETURNING id`, [show, number, dress?.seasonName || 'ZT Bench ' + key, world.events.length])).id;
      // The show's art given with the definition (a live preview's, read by the app: its database has the real show, the preview
      // service's doesn't), else borrowed from a real show here, else the project's own generated art.
      if (dress?.art?.given) {
        const g = dress.art.given;
        await db.query(`UPDATE shows SET art_url = $2, backdrop_url = $3, logo_url = $4, art_style = $5, backdrop_style = $6 WHERE slug = $1`, [slug, g.art || null, g.backdrop || null, g.logo || null, g.artStyle ?? null, g.backdropStyle ?? null]);
        if (g.season) await db.query(`UPDATE show_seasons SET art_url = $2 WHERE id = $1`, [season, g.season]);
      } else if (dress?.art?.borrow) await require('../../scripts/dev-test/fixture-art.js').borrow(db, slug, dress.art.borrow);
      else if (dress?.art?.generated) await require('../../scripts/dev-test/fixture-art.js').generated(db, slug, dress.art.generated);
      ids.seasons[contextId] = { id: season, slug, number, ...(sport ? { sport: { league: world.context.key, events: slugOf(key, 'c' + (ci + 1)) } } : {}) };
      ids.groups[contextId] = (await one(`INSERT INTO league_groups (created_by) VALUES ($1) RETURNING id`, [owner])).id;
      // (An athlete's position and the provider's id for them: how the server knows a kept line's person, score.ts peopleOf.)
      // (A slate's athlete's team is the cast's tribe_name: how the server knows a holding's games, air-times.ts stampGameLocks.)
      // (In one statement: a real-size sports pool is hundreds of athletes, runtime-sports.cjs REAL.)
      const cast = world.participants.map((c, i) => [c.name, c.photoUrl || null, i, sport ? c.role || null : null, sport ? JSON.stringify({ [PROVIDER]: c.id }) : null, sport && c.team ? c.team : null]);
      if (cast.length) await db.query(`INSERT INTO season_cast (season_id, name, photo_url, sort_order, role, provider_ids, tribe_name) SELECT $1, x.name, x.photo_url, x.sort_order, x.role, x.provider_ids, x.tribe_name FROM unnest($2::text[], $3::text[], $4::int[], $5::text[], $6::jsonb[], $7::text[]) WITH ORDINALITY AS x(name, photo_url, sort_order, role, provider_ids, tribe_name, n) ORDER BY x.n`, [season, ...[0, 1, 2, 3, 4, 5].map(k => cast.map(r => r[k]))]);
    }
    for (const [gi, game] of document.games.entries()) {
      const state = snap.games[game.id].state, season = ids.seasons[game.contextId], slug = slugOf(key, 'g' + (gi + 1));
      const id = (await one(`INSERT INTO leagues (name, slug, join_code, state, created_by, group_id, group_position, couch_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [game.name || state.settings.leagueTypeId || game.id, slug, ('G' + key + gi).toUpperCase().slice(0, 12), JSON.stringify(stateFor(state, season)), owner, ids.groups[game.contextId], gi, ids.couchId])).id;
      ids.leagues[game.id] = id;
      // A stage of a game in stages (stages.cjs: its own game in the definition, after its parent): a league of its own tied to the
      // game's (leagues.stage_of, stage_key), as engine-lab.ts makeStages makes one; the game's seats and memberships under the same
      // player ids (below), as stages.ts mirrors them. The server reads the game's table from them (answer-points.ts stageWalk).
      if (game.stageOf !== undefined) await db.query(`UPDATE leagues SET stage_of = $2, stage_key = $3 WHERE id = $1`, [id, ids.leagues[game.stageOf], game.stageKey]);
      for (const [i, p] of state.players.entries()) await db.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, 0)`, [id, ids.users[p.id].id, p.id, (Object.values(game.roles || {}).includes('commissioner') ? game.roles[p.id] === 'commissioner' : !i) ? 'commissioner' : 'member']); // (the commissioner the definition's roles name, else the first seat: the runtime's runsGame)
    }
    return ids;
  } catch (error) { await down(key, dbUrl).catch(() => {}); throw error; }
}

/** Write the runtime's mutable state: game states, schedule (shifted to now), marks, answers, accepted results. */
// The season's confirmed phase starts (a world with context.phaseStarts), as the desk confirms them: its rulebook made as the
// season's own (db/rulebooks.js ensureSeasonRulebook; the format's template already exists) and each start set the desk's way
// (setPhaseStart), a start not yet confirmed cleared. The server reads them back (phase-starts.ts leaguePhases).
async function syncPhases(db, seasonId, world) {
  if (!world.context.phaseStarts) return;
  const Rb = require('../../db/rulebooks.js'), made = await Rb.ensureSeasonRulebook(db, seasonId);
  if (!made?.row) throw Error('No season rulebook for the phase starts');
  for (const p of require('./explorer/runtime-data.cjs').phaseList(world).filter(x => !x.first)) {
    const r = await Rb.setPhaseStart(db, made.row.id, p.id, p.from);
    if (r?.refused) throw Error('Phase start refused: ' + JSON.stringify(r.refused));
  }
}
/**
 * A sports season's games as the server reads them (the header): each event a linked game at its air time, and the game's own row,
 * final with its box score once the event is released. Written whole each sync (season_events went with the episodes).
 */
async function syncSport(db, season, world, clock, shiftMs) {
  const { league, events } = season.sport, now = Date.parse(clock);
  await db.query(`DELETE FROM sports_events WHERE provider = $1 AND event_id LIKE $2`, [PROVIDER, events + '-%']);
  const people = JSON.stringify(Object.fromEntries(world.participants.map(p => [p.id, { team: null, position: p.role || null }])));
  const Sp = require('./explorer/runtime-sports.cjs');
  // A slate (a week of several games, 2026-11-14): the season's slate row (the server reads its games by episode as a week's), and
  // each week's games, each a linked game at its own start with its two teams, each its own kept final once the week is released.
  if (Sp.slateOf(world.context)) {
    await db.query(`INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key) VALUES ($1, $2, $3, 2099, 'regular', 'week', '[]'::jsonb, $4) ON CONFLICT (season_id) DO NOTHING`, [season.id, PROVIDER, league, PROVIDER + ':' + events]);
    for (const e of world.events) {
      // (A week in progress: its fact holds the games final so far while the event is unavailable. A game called off: its row over
      // without a final.)
      const done = released(e), data = world.facts.find(f => f.eventId === e.id)?.data || null, off = Sp.offOf(e);
      if (done && !data?.games) throw Error("A released slate week needs each of its games' box scores: " + e.id);
      for (const [j, g] of Sp.gamesOf(world.context, e).entries()) {
        const id = events + '-e' + e.number + '-g' + (j + 1), at = g.airAt ? new Date(Date.parse(g.airAt) + shiftMs).toISOString() : null, lines = data?.games?.[g.id] || null, called = calledOf(off[g.id]), final = !!lines;
        const teams = JSON.stringify(g.teams.map(t => ({ id: t, name: t })));
        const who = JSON.stringify(Object.fromEntries(world.participants.filter(p => g.teams.includes(p.team)).map(p => [p.id, { team: p.team, position: p.role || null }])));
        await db.query(`INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at, teams, lines_at, lines_final) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, now(), true)`, [season.id, e.number, PROVIDER, league, id, (e.title || 'Week') + ' · ' + g.teams.join(' at '), at, teams]);
        await db.query(`INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, final, final_at, lines, people, lines_at, called) VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $7 THEN now() END, $8::jsonb, $9::jsonb, CASE WHEN $7 THEN clock_timestamp() END, $10)`,
          [PROVIDER, league, id, g.teams.join(' at '), at, final || called ? 'post' : g.airAt && Date.parse(g.airAt) <= now ? 'in' : 'pre', final, lines ? JSON.stringify(lines) : null, final ? who : null, called]);
      }
    }
    return;
  }
  for (const e of world.events) {
    // (An episode's one game called off: its row over without a final, no lines.)
    const id = events + '-e' + e.number, at = e.airAt ? new Date(Date.parse(e.airAt) + shiftMs).toISOString() : null, called = Sp.isOff(e) ? calledOf(e.resultStatus) : null, done = released(e) && !called;
    const data = done ? world.facts.find(f => f.eventId === e.id)?.data : null;
    if (done && (e.resultStatus === 'partial' || !data?.lines)) throw Error('A released sport event needs its final box score: ' + e.id);
    // (A field's lines as the app keeps them, each one's place in them from the standings, and its standings in its shape.)
    const lines = data ? Sp.keptLines(world.context, data) : null, shape = data ? Sp.shapeOf(world.context, data, e.title || id) : null;
    // (lines_final on the link: the season's stats fill, stats.ts, has nothing to ask for.)
    await db.query(`INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at, lines_at, lines_final) VALUES ($1, $2, $3, $4, $5, $6, $7, now(), true)`, [season.id, e.number, PROVIDER, league, id, e.title || null, at]);
    await db.query(`INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, final, final_at, lines, people, shape, lines_at, called) VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $7 THEN now() END, $8::jsonb, $9::jsonb, $10::jsonb, CASE WHEN $7 THEN clock_timestamp() END, $11)`,
      [PROVIDER, league, id, e.title || null, at, done || called ? 'post' : e.airAt && Date.parse(e.airAt) <= now ? 'in' : 'pre', done, lines ? JSON.stringify(lines) : null, done ? people : null, shape ? JSON.stringify(shape) : null, called]);
  }
}
async function sync(ids, snap, document, shiftMs) {
  const db = await checked(ids.db || undefined), client = await db.connect();
  try {
    await client.query('BEGIN');
    for (const [contextId, world] of Object.entries(snap.contexts)) {
      const season = ids.seasons[contextId], sport = isSport(world);
      await syncPhases(client, season.id, world);
      await client.query(`DELETE FROM season_episodes WHERE season_id = $1`, [season.id]);
      const who = new Map(world.participants.map(p => [p.id, p.name]));
      for (const e of world.events) {
        // A finale's recap names the winner (as a real one leads with), not the whole field; recaps fit the column's 1000 characters.
        const exits = released(e) ? world.facts.find(f => f.eventId === e.id)?.data.events || [] : [], out = exits.map(x => who.get(x.castawayId));
        const won = exits.find(x => x.method === require('../../src/lib/game/formats').formatFor(world.context.format.id).winnerExitMethod);
        // (A sport's game has no recap: nobody goes home, and its story is its box score.)
        const summary = released(e) && !sport ? ('Synthetic recap of episode ' + e.number + (won ? ': ' + who.get(won.castawayId) + ' won the season.' : out.length ? ': ' + out.join(' and ') + ' went home.' : ': nobody went home.')).slice(0, 1000) : null;
        await client.query(`INSERT INTO season_episodes (season_id, number, air_at, runtime_min, source, title, summary, summary_at) VALUES ($1, $2, $3, 60, 'admin', $4, $5, CASE WHEN $5::text IS NULL THEN NULL ELSE now() END)`, [season.id, e.number, e.airAt ? new Date(Date.parse(e.airAt) + shiftMs).toISOString() : null, e.title || null, summary]);
      }
      const first = world.events.find(e => e.airAt);
      if (first) await client.query(`UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date, air_time = ($2::timestamptz AT TIME ZONE air_tz)::time WHERE id = $1`, [season.id, new Date(Date.parse(first.airAt) + shiftMs).toISOString()]);
      if (sport) await syncSport(client, season, world, snap.clock, shiftMs);
      // The season's accepted results, from the shared facts (stats, calls and the not-playing fallback read these).
      await client.query(`DELETE FROM season_decisions WHERE season_id = $1`, [season.id]);
      const name = new Map(world.participants.map(p => [p.id, p.name]));
      for (const f of world.facts) {
        const e = world.events.find(x => x.id === f.eventId);
        if (!e || !['final', 'corrected'].includes(e.resultStatus)) continue;
        for (const out of f.data.events || []) await client.query(`INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at) VALUES ($1, $2, 'elimination', $3, $4, '', 'accepted', true, now())`, [season.id, e.number, name.get(out.castawayId), out.method]);
        for (const m of f.data.scoringEvents || []) await client.query(`INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at) VALUES ($1, $2, 'event', $3, '', $4, 'accepted', true, now())`, [season.id, e.number, name.get(m.castawayId), m.type]);
      }
      // Who voted for whom (a bounty's record) and the pairs the show forms (group slots' format timeline): the season's stored research answer, source 'combined', as vote-records.ts reads it
      // on every read and write (runtime-data.cjs researchOf: the same payload the runtime reads). The zt show's own rows only.
      const showId = (await client.query(`SELECT show_id FROM show_seasons WHERE id = $1`, [season.id])).rows[0].show_id;
      await client.query(`DELETE FROM episode_research WHERE show_id = $1`, [showId]);
      for (const f of world.facts) {
        const e = world.events.find(x => x.id === f.eventId);
        let payload = e && released(e) && !sport ? require('./explorer/runtime-data.cjs').researchOf(world, f.data, e.number) : null;
        // Research's facts on the episode (a world's bank: who says the title quote), as episode-facts.ts reads them.
        const tq = e && released(e) && f.data.episodeFacts?.titleQuote;
        if (tq) payload = { ...(payload || {}), episodeFacts: { titleQuote: tq.state === 'who' ? { isQuote: 'yes', line: 'Quote', by: tq.name || name.get(tq.who), sure: 'high' } : { isQuote: 'no', line: null, by: null, sure: 'high' } } };
        if (payload) await client.query(`INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4, $5, 'combined')`, [showId, season.number, e.number, JSON.stringify(payload), JSON.stringify({ source: 'zt-gameplay-bench' })]);
      }
      // The trivia round written after each episode (a world's bank), as the bot's trivia research files it (trivia_questions, 0140:
      // live, made after the episode, before the next one's start, which is the round's lock: trivia-key.ts reads it as it stood then).
      await client.query(`DELETE FROM trivia_questions WHERE season_id = $1`, [season.id]);
      for (const f of world.facts) {
        const e = world.events.find(x => x.id === f.eventId);
        if (!e || !released(e) || !Array.isArray(f.data.trivia)) continue;
        const at = new Date(Date.parse(e.airAt) + shiftMs + 3 * 3600000).toISOString();
        // (Each with an id of its own: the round's answers are keyed by it. Every copy of a world has the same rounds, so each files
        // them under ids made from its own key (triviaId), and its answers to them say the same: game_answers, below.)
        for (const t of f.data.trivia) await client.query(`INSERT INTO trivia_questions (id, season_id, made_after, episode, kind, question, options, answer, source, status, created_at) VALUES ($8, $1, $2, $2, $3, $4, $5, $6, 'zt-gameplay-bench', 'live', $7)`, [season.id, e.number, t.kind === 'person' ? 'cast' : t.kind === 'number' ? 'number' : 'text', t.question, JSON.stringify(t.options), t.answer, at, triviaId(ids.key, t.id)]);
      }
      // Weekly Bingo (runtime-bingo.cjs): each aired episode's card of the show's moments and what each person ticked (bingo_cards,
      // bingo_marks: a card kept from its first tick, so the server counts the runtime's lines), and the season's own bank (bingo_squares:
      // the format's moments, by likelihood) for the cards of episodes still to air, which the server deals from it.
      const Bg = require('./explorer/runtime-bingo.cjs');
      const bingoGames = document.games.filter(g => g.contextId === contextId && snap.games[g.id] && Bg.on(snap.games[g.id].state));
      if (bingoGames.length) {
        await client.query(`DELETE FROM bingo_cards WHERE season_id = $1`, [season.id]);
        await client.query(`DELETE FROM bingo_squares WHERE season_id = $1`, [season.id]);
        const latest = Math.max(0, ...world.events.filter(released).map(e => e.number));
        for (const sq of Bg.bankOf(world, latest + 1)) await client.query(`INSERT INTO bingo_squares (season_id, episode, label, likelihood, status) VALUES ($1, NULL, $2, $3, 'live')`, [season.id, String(sq.label).slice(0, 60), sq.likelihood]);
        const seats = [...new Set(bingoGames.flatMap(g => snap.games[g.id].state.players.map(p => p.id)))].filter(id => ids.users[id]);
        const start = Math.min(...bingoGames.map(g => S.startEpisode(snap.games[g.id].state) ?? Infinity));
        for (const e of world.events) {
          if (!released(e) || e.number < start) continue;
          const at = new Date(Date.parse(e.airAt) + shiftMs + 30 * 60000).toISOString();
          for (const r of Bg.episodeCards(document, world, seats, e.number)) {
            if (!r.card || !r.ticked.length) continue;
            const card = (await client.query(`INSERT INTO bingo_cards (user_id, season_id, episode, squares, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id`, [ids.users[r.personId].id, season.id, e.number, JSON.stringify(r.card), at])).rows[0].id;
            for (const sq of r.ticked) await client.query(`INSERT INTO bingo_marks (card_id, square, marked_at) VALUES ($1, $2, $3)`, [card, sq, at]);
          }
        }
      }
      for (const m of world.marks) {
        const user = ids.users[m.personId].id;
        await client.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through, early_seen = NULL, early_night = NULL`, [user, season.id, m.through]);
        await client.query(`UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[])`, [user, document.games.filter(g => g.contextId === contextId).map(g => ids.leagues[g.id]), m.through]);
      }
      // Weekly Calls: each person's calls (episode_calls, the runtime's calls store), a cast call by its season_cast id (the
      // materialized cast, matched by name). Removing the season or the user removes them (both cascade).
      if (snap.stores.calls?.[contextId]) {
        await client.query(`DELETE FROM episode_calls WHERE season_id = $1`, [season.id]);
        const castId = new Map((await client.query(`SELECT id, name FROM season_cast WHERE season_id = $1`, [season.id])).rows.map(r => [r.name, r.id]));
        for (const c of snap.stores.calls[contextId]) {
          const answer = c.question === 'out' ? castId.get(name.get(c.answer)) : c.answer;
          if (!answer) throw Error('A call names someone not in the materialized cast: ' + c.answer);
          await client.query(`INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, $3, $4, $5)`, [ids.users[c.personId].id, season.id, c.episode, c.question, answer]);
        }
      }
    }
    for (const game of document.games) {
      const league = ids.leagues[game.id];
      await client.query(`UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1`, [league, JSON.stringify(stateFor(snap.games[game.id].state, ids.seasons[game.contextId], shiftMs))]);
      // Mid-season waivers: the week's private claims (waiver_claims), the runtime's store, in its order (updated_at a step apart).
      await client.query(`DELETE FROM waiver_claims WHERE league_id = $1`, [league]);
      for (const [periodId, week] of Object.entries(snap.stores.waivers?.[game.id]?.weeks || {})) for (const [playerId, x] of Object.entries(week).sort(([, a], [, b]) => a.seq - b.seq))
        await client.query(`INSERT INTO waiver_claims (league_id, period_id, player_id, pairs, pickup_ids, drop_id, add_ids, updated_at) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb, now() + make_interval(secs => $8))`, [league, periodId, playerId, JSON.stringify(x.claim.pairs), JSON.stringify(x.claim.pickupIds || []), x.claim.dropId || null, JSON.stringify(x.claim.addIds || []), x.seq / 1000]);
      await client.query(`DELETE FROM game_answers WHERE league_id = $1`, [league]);
      const trivia = new Set(G.askOf(G.fullSpec(game.spec)).filter(q => G.isTrivia(q)).map(q => q.id));
      for (const r of snap.stores.answers[game.id] || []) {
        // A trivia round's answer is keyed by its questions' ids: this copy's own (triviaId), as its rows are filed.
        const answer = trivia.has(r.question) && J.object(r.answer) ? Object.fromEntries(Object.entries(r.answer).map(([id, o]) => [triviaId(ids.key, id), o])) : r.answer;
        await client.query(`INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, guessed) VALUES ($1, $2, $3, $4, $5, $6, $7)`, [league, r.playerId, r.question, r.episode, JSON.stringify(answer), r.guessed ? null : ids.users[r.playerId]?.id || null, !!r.guessed]);
      }
      // Secret roles: the deal (secret_role_deals), the runtime's (seeded from the game's id), replacing any the server made on a read
      // (its seed is random); none yet, none. The stamps travel with the state. Cascades with the league.
      if (snap.stores.roles && game.id in snap.stores.roles) {
        await client.query(`DELETE FROM secret_role_deals WHERE league_id = $1`, [league]);
        const d = snap.stores.roles[game.id];
        if (d) await client.query(`INSERT INTO secret_role_deals (league_id, seed, seats, holders, role) VALUES ($1, $2, $3, $4, $5)`, [league, d.seed, JSON.stringify(d.seats), JSON.stringify(d.holders), d.role]);
      }
      // The top scorer's twist: each episode's choice, open or filed (twist_choices), the runtime's twists store; the filed ones are
      // stamped on the state's episodes already (as twists.ts stamps them). Cascades with the league.
      if (snap.stores.twists?.[game.id]) {
        await client.query(`DELETE FROM twist_choices WHERE league_id = $1`, [league]);
        for (const [n, r] of Object.entries(snap.stores.twists[game.id])) await client.query(`INSERT INTO twist_choices (league_id, episode, player_id, twist, filed, how) VALUES ($1, $2, $3, $4, $5, $6)`, [league, Number(n), r.playerId, r.twist, !!r.filed, r.how]);
      }
      // A card the bot chooses or a host writes: each episode's choice the runtime stamped (stampAllCards), filed where the server reads
      // it (card_choices, the season's, by a stand-in; host_cards, the league's), so its stamp on every read is the runtime's.
      const card = G.cardOf(S.gameOf(snap.games[game.id].state));
      if (card && G.chosenCard(card)) {
        const eps = snap.games[game.id].state.episodes.filter(ep => ep.cardChoice?.moments?.length);
        if (G.hostCard(card)) {
          await client.query(`DELETE FROM host_cards WHERE league_id = $1`, [league]);
          for (const ep of eps) await client.query(`INSERT INTO host_cards (league_id, episode, player_id, moments, filed, how) VALUES ($1, $2, $3, $4, true, 'host')`, [league, ep.number, ep.cardChoice.host, ep.cardChoice.moments]);
        } else {
          const seasonId = ids.seasons[game.contextId].id;
          await client.query(`DELETE FROM card_choices WHERE season_id = $1`, [seasonId]);
          for (const ep of eps) await client.query(`INSERT INTO card_choices (season_id, episode, asked, moments, status, made_by) VALUES ($1, $2, $3, $4, 'live', 'stand-in')`, [seasonId, ep.number, JSON.stringify(card.of), JSON.stringify(ep.cardChoice.moments)]);
        }
      }
      // Beat the bot: its calls (bot_calls, filed as a stand-in's: never production's), the runtime's bot store. Cascades with the league.
      if (snap.stores.bot?.[game.id]) {
        await client.query(`DELETE FROM bot_calls WHERE league_id = $1`, [league]);
        for (const r of snap.stores.bot[game.id]) await client.query(`INSERT INTO bot_calls (league_id, question, episode, answer, made_by) VALUES ($1, $2, $3, $4, 'stand-in')`, [league, r.question, r.episode, JSON.stringify(r.answer)]);
      }
    }
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}

/**
 * Social setup the runtime doesn't model (chat, reactions, reveal lines, GIFs), seeded once so host pages such as
 * Tonight have their recap/discussion sections. Timed from each episode's shifted air time. The after-air message names
 * who went home on purpose: it exercises the app's hiding for people who are behind. GIF URLs are placeholders on an
 * allowed host (the app only accepts KLIPY/GIPHY media); real GIF art needs a cached-asset decision (docs/VISUAL-ASSETS.md).
 */
async function seedSocial(ids, snap, document, shiftMs) {
  const db = await checked(ids.db || undefined), people = snap.people, user = id => ids.users[id].id, name = new Map(people.map(p => [p.id, p.name]));
  for (const [contextId, world] of Object.entries(snap.contexts)) {
    const season = ids.seasons[contextId].id, league = ids.leagues[document.games.find(g => g.contextId === contextId)?.id];
    const who = new Map(world.participants.map(p => [p.id, p.name])), markOf = id => world.marks.find(m => m.personId === id).through;
    const at = (e, minutes) => new Date(Date.parse(e.airAt) + shiftMs + minutes * 60000).toISOString();
    const say = async (row) => (await db.query(`INSERT INTO chat_messages (league_id, couch_id, season_id, user_id, author_name, type, text, created_at, author_seen) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`, row)).rows[0].id;
    for (const e of world.events.filter(released)) {
      // The after-air line is written by someone who has seen the episode (nobody posts about an exit they haven't watched).
      const a = people[e.number % people.length], seenIt = people.filter(p => markOf(p.id) >= e.number), b = seenIt[e.number % Math.max(1, seenIt.length)];
      if (league) {
        await say([league, null, null, user(a.id), a.name, 'message', 'Who are we all starting for episode ' + e.number + '?', at(e, -60), e.number - 1]);
        const out = (world.facts.find(f => f.eventId === e.id)?.data.events || []).map(x => who.get(x.castawayId));
        if (b) {
          // (A sport's line names the game: nobody went home. The route checks' spoiler token for it: api-checks.cjs sportLine.)
          const after = await say([league, null, null, user(b.id), b.name, 'message', isSport(world) ? 'Cannot believe how game ' + e.number + ' ended' : out.length ? 'Cannot believe ' + out[0] + ' went home' : 'Nobody went home?!', at(e, 70), e.number]);
          await db.query(`INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)`, [after, user(a.id), '😮']);
        }
        for (const p of people.filter(p => markOf(p.id) >= e.number)) await say([league, null, null, user(p.id), p.name, 'reveal', p.name + ' revealed episode ' + e.number, at(e, 180 + people.indexOf(p) * 7), e.number]);
      }
      for (const p of people.filter(p => markOf(p.id) >= e.number)) await db.query(`INSERT INTO episode_gifs (user_id, season_id, episode, gif) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`, [user(p.id), season, e.number, JSON.stringify({ id: 'ztgb' + e.number + people.indexOf(p), url: 'https://static.klipy.com/zt-bench/' + e.number + '-' + people.indexOf(p) + '.gif', w: 200, h: 150, title: name.get(p.id) + ' on episode ' + e.number })]);
    }
    const next = world.events.find(e => !released(e) && e.airAt);
    if (next) await say([null, ids.couchId, season, user(people[0].id), people[0].name, 'message', 'Anyone watching episode ' + next.number + ' live?', at(next, -120), markOf(people[0].id)]);
  }
}

/** What the app's real writes left: per-game state, per-person marks, answers. */
async function read(ids) {
  const db = await checked(ids.db || undefined), leagues = Object.values(ids.leagues), users = Object.values(ids.users).map(u => u.id);
  const states = (await db.query(`SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])`, [leagues])).rows;
  const members = (await db.query(`SELECT league_id, player_id, role, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[])`, [leagues])).rows;
  const follows = (await db.query(`SELECT user_id, season_id, seen_through FROM show_follows WHERE user_id = ANY($1::text[])`, [users])).rows;
  const answers = (await db.query(`SELECT league_id, player_id, question, episode, answer, guessed FROM game_answers WHERE league_id = ANY($1::uuid[])`, [leagues])).rows;
  // Weekly Calls: each person's calls, a cast call named (its season_cast row), as the runtime compares them by name.
  const calls = (await db.query(`SELECT c.user_id, c.season_id, c.episode, c.question, c.answer, sc.name AS cast_name FROM episode_calls c LEFT JOIN season_cast sc ON sc.season_id = c.season_id AND sc.id::text = c.answer WHERE c.user_id = ANY($1::text[])`, [users])).rows;
  // The top scorer's twist: each game's choices by episode, open or filed.
  const twists = (await db.query(`SELECT league_id, episode, player_id, twist, filed, how FROM twist_choices WHERE league_id = ANY($1::uuid[])`, [leagues])).rows;
  // Mid-season waivers: each week's private claims, in the order "who has claims in" lists them.
  const claims = (await db.query(`SELECT league_id, period_id, player_id, pairs FROM waiver_claims WHERE league_id = ANY($1::uuid[]) ORDER BY updated_at, player_id`, [leagues])).rows;
  return { states: new Map(states.map(r => [r.id, r.state])), members, follows, answers, calls, twists, claims };
}

/** A materialized season's cast, season_cast id -> name (a call names someone by their season_cast id). */
async function castNames(ids, seasonId) {
  const db = await checked(ids.db || undefined);
  return new Map((await db.query(`SELECT id, name FROM season_cast WHERE season_id = $1`, [seasonId])).rows.map(r => [r.id, r.name]));
}

const hasSports = async db => !!(await db.query(`SELECT to_regclass('public.sports_events') AS t`)).rows[0].t;
async function down(key, dbUrl) {
  if (!/^[0-9a-f]{8}$/.test(key)) throw Error('Unexpected bench case key');
  const db = await checked(dbUrl || undefined), like = slugOf(key, '%');
  const users = (await db.query(`SELECT id FROM "user" WHERE username LIKE $1`, ['%\\_ztgb' + key + '_%'])).rows.map(r => r.id);
  const groups = (await db.query(`SELECT DISTINCT group_id FROM leagues WHERE slug LIKE $1 AND group_id IS NOT NULL`, [like])).rows.map(r => r.group_id);
  await db.query(`DELETE FROM leagues WHERE slug LIKE $1`, [like]);
  if (groups.length) await db.query(`DELETE FROM league_groups WHERE id = ANY($1::uuid[])`, [groups]);
  // A copy that shares another case's people (up's opts.users) has none of its own: its couch is any bench person's, or one whose
  // maker is gone already (the case holding the people removed first, as a story closed partway removes it).
  await db.query(`DELETE FROM couches c WHERE c.name = $1 AND (c.created_by = ANY($2::text[]) OR c.created_by IN (SELECT id FROM "user" WHERE username ~ '_ztgb[0-9a-f]{8}[0-9]{1,2}$') OR NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = c.created_by))`, ['ZT Bench ' + key, users]);
  await db.query(`DELETE FROM shows WHERE slug LIKE $1`, [like]);
  // A sports case's games (shared rows, no cascade: the header). (A worktree's database from before the sports tables has none.)
  if (await hasSports(db)) await db.query(`DELETE FROM sports_events WHERE provider = $1 AND event_id LIKE $2`, [PROVIDER, like]);
  if (users.length) await db.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [users]);
}
/** A couch member who plays none of the case's games (a watcher: show games slice 3, BACKLOG 319): their sign-in (the bench's
 *  password), their place on the case's couch, and their mark on each of its seasons (show_follows.seen_through), so the couch's games
 *  read at it. Named as the case's people are, so down(key) removes them with the rest. Returns { id, username }. */
async function addWatcher(ids, name, through, dbUrl) {
  const db = await checked(ids.db || dbUrl || undefined);
  const { hashPassword } = await import('better-auth/crypto');
  const id = crypto.randomUUID().replace(/-/g, ''), username = usernameOf(ids.key, Object.keys(ids.users).length + 1, name);
  await db.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $2, now(), now())`, [id, name, username + '@example.invalid', username]);
  await db.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, await hashPassword(PASSWORD)]);
  await db.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')`, [ids.couchId, id]);
  for (const s of Object.values(ids.seasons)) await db.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through`, [id, s.id, through]);
  ids.users[name.toLowerCase()] = { id, username };
  return { id, username };
}
/** Mark people of a case as computer players in every one of its games (state.players[].automated, as the engine's own bots are), so
 *  the app draws them as bots (a world that names its bots: glance-world.js --state=bots). Returns how many games changed. */
async function markBots(ids, personIds, dbUrl) {
  const db = await checked(ids.db || dbUrl || undefined);
  let n = 0;
  for (const league of Object.values(ids.leagues)) {
    const { rows } = await db.query(`SELECT state FROM leagues WHERE id = $1 AND slug LIKE 'zt-gb-%'`, [league]);
    if (!rows[0]) continue;
    const state = rows[0].state;
    let changed = false;
    for (const p of state.players || []) if (personIds.includes(p.id) && !p.automated) { p.automated = true; changed = true; }
    if (changed) { await db.query(`UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1`, [league, JSON.stringify(state)]); n++; }
  }
  return n;
}
/** Remove every bench case's rows (after a crash or an Atlas restart). */
async function downAll(dbUrl) {
  const db = await checked(dbUrl || undefined);
  const keys = new Set((await db.query(`SELECT username FROM "user" WHERE username ~ '_ztgb[0-9a-f]{8}[0-9]{1,2}$' OR username LIKE 'zt\\_gb\\_%'`)).rows.map(r => (r.username.match(/_ztgb([0-9a-f]{8})\d+$/) || r.username.match(/^zt_gb_([0-9a-f]{8})_/) || [])[1]).filter(Boolean));
  for (const slug of (await db.query(`SELECT slug FROM shows WHERE slug LIKE 'zt-gb-%'`)).rows.map(r => r.slug)) keys.add(slug.split('-')[2]);
  if (await hasSports(db)) for (const id of (await db.query(`SELECT event_id FROM sports_events WHERE provider = $1 AND event_id LIKE 'zt-gb-%'`, [PROVIDER])).rows.map(r => r.event_id)) keys.add(id.split('-')[2]);
  for (const key of keys) if (/^[0-9a-f]{8}$/.test(key)) await down(key, dbUrl);
  return [...keys];
}
/**
 * Remove every case older than `olderThanMs` but those in `keep` (a live preview's sweep, docs/PLAN-preview-release.md step 7: any
 * copy older than the longest a preview lives goes, whether the registry knows it or not). A case's age is its show's (every case
 * writes one), its people's or its couch's. Returns the keys removed.
 */
async function downStale(olderThanMs, keep = new Set(), dbUrl) {
  const db = await checked(dbUrl || undefined), secs = Math.max(0, Math.round(olderThanMs / 1000));
  const keys = new Set((await db.query(`SELECT slug FROM shows WHERE slug LIKE 'zt-gb-%' AND created_at < now() - make_interval(secs => $1)`, [secs])).rows.map(r => r.slug.split('-')[2]));
  for (const r of (await db.query(`SELECT username FROM "user" WHERE username ~ '_ztgb[0-9a-f]{8}[0-9]{1,2}$' AND "createdAt" < now() - make_interval(secs => $1)`, [secs])).rows) keys.add(r.username.match(/_ztgb([0-9a-f]{8})\d+$/)[1]);
  for (const r of (await db.query(`SELECT name FROM couches WHERE name ~ '^ZT Bench [0-9a-f]{8}$' AND created_at < now() - make_interval(secs => $1)`, [secs])).rows) keys.add(r.name.slice(9));
  const gone = [...keys].filter(k => /^[0-9a-f]{8}$/.test(k) && !keep.has(k));
  for (const key of gone) await down(key, dbUrl);
  return gone;
}
const close = async () => { const all = [...pools.values()]; pools.clear(); await Promise.all(all.map(p => p.end())); };
module.exports = { up, sync, seedSocial, addWatcher, markBots, read, castNames, down, downAll, downStale, close, PASSWORD, PROVIDER, released, _guard: { allowed, marked } };

if (require.main === module) {
  // down-all: this checkout's database and every worktree's (cases may have rendered in a worktree's app).
  const all = async () => { let n = 0; for (const w of require('./worktrees.cjs').worktreeApps()) n += (await downAll(w.main ? undefined : w.db)).length; return n; };
  (process.argv[2] === 'down-all' ? all().then(n => console.log('[zt-gb] removed', n, 'bench case(s)')) : Promise.reject(Error('usage: node tools/gameplay-bench/live-db.cjs down-all')))
    .catch(e => { console.error(e.message); process.exitCode = 1; }).finally(close);
}
