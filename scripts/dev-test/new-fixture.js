// Dev-only test bank for the new design's foundation (docs/PLAN-new-design.md step 0b): a zt couch shaped like
// the live one after 0101 and 0103. Three linked leagues (Outlast, Weekly Lineup, Survival Pool) on a zt
// show's season 51, four people on all three (the mock's demo names: alex runs them, riley is a Game admin in
// the lineup league), results through episode 5 and everyone revealed through 5 except sam (3). Weekly at
// 8 PM Eastern, 90 minutes, with episode 6 three days from today. Three starting tribes (Toka, Savu, Dina); the
// season's cast is approved and its accepted results (season_decisions) are the lineup league's, for the stats.
//
// Also, for sharing and access checks: a zt Traitors season that riley follows openly (through 2) and jordan
// privately (through 4), with a made-up cast whose faction rides as its tribe and results through 3 (two Traitors,
// one banished in 2, the other's "voted out a fellow Traitor" in 2: the stats' secret-role guard); and a league
// outside the group on the same season, on its own couch ("ZT Extra": alex and casey), ready to link.
//
// The couch's chat (step 4), timed around the airings: riley, jordan and sam talking before, during and after
// episodes 4 and 5 across the three linked leagues (one conversation), their reveal lines and a few reactions; and,
// on the Traitors (a show the couch only watches, no league), jordan and riley on the couch's own chat. Nothing is
// alex's, so a check can count what alex posts.
//
//   node scripts/dev-test/new-fixture.js up      create (or refresh) it, print the logins
//                                       up --art   the same, its shows dressed in the real Survivor's and Traitors' art (fixture-art.js)
//   node scripts/dev-test/new-fixture.js down    remove every row it made
//
// Also a module: `const { up, down, PEOPLE, PASSWORD } = require("./new-fixture")`; `up` resolves
// { couchId, extraCouchId, seasonId, traitorsSeasonId, groupId, leagues: { outlast, lineup, pool, extra }, users: { alex, ... } }.
// Every row is keyed on zt-nd- slugs and zt_nd_ usernames, so `down` can't touch real data. Refuses a
// non-local database.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const PEOPLE = ["alex", "riley", "jordan", "sam", "casey"];
const username = (who) => `zt_nd_${who}`;
const SHOW = "zt-nd-survivor";
const TRAITORS = "zt-nd-traitors";
// The season's shape: 13 episodes, results in through episode 5, everyone revealed through 5 but sam (3). up()'s `episodes`,
// `through` and `seen` change it for one bring-up (short-games-fixture.js: a busy 20-episode season), the defaults for the rest.
let EPISODES = 13;
let CURSOR = 5; // results in through episode 5
let SEEN = { alex: 5, riley: 5, jordan: 5, sam: 3 };
// `finalists`: the finale as Survivor's ends (release 1.2's finale fix): the two before the winner lose the final vote (the format's
// end-of-game exit), not Voted Out, so the season ends on a boot, two finalists and the winner. The made-up season's; a real one has its own.
let FINALISTS = false;
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

// The cast: Survivor 51's real castaways and the front page's photos of them (public/landing), never app users.
// The first one listed goes home first; placement counts up from the first out, the winner last.
const FACES = [
  "aaliyah-puglia", "alexis-levine", "ana-sani", "brady-booker", "carter-krull", "cristian-chavez", "danny-kilby", "devin-way",
  "eric-macksoud", "jelly-loblack", "jenna-doore", "kristin-flickinger", "lewis-kelly", "linnea-capobianco", "maggie-nestor",
  "mike-pinsky", "ori-jean-charles", "sharonda-cox",
];
const nameOf = (slug) => slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
// Three starting tribes, dealt in turn (the demo builder merges them at episode 6).
const TRIBES = [["toka", "Toka", "#e0b23a"], ["savu", "Savu", "#9b6bd0"], ["dina", "Dina", "#f3214a"]];
// A longer season (more than 17 episodes) adds made-up castaways after the real 18, no photos, so someone goes home each episode.
const MORE = ["Quinn Ash", "Remy Bell", "Sage Cole", "Tess Dunn", "Uri Eke", "Vida Faye", "Wes Gale", "Xan Hart", "Yuki Iles", "Zane Joy", "Abe Kerr", "Bo Lane", "Cy Moss"];
// `real` (up's option, real-season.js's load): the fixture plays a real season as it happened instead: its cast as billed (dealt a
// tribe at a time, so each game's draft takes from both), its real tribes, merge, boots, exits, accepted events, schedule and
// write-ups, and no side bets (the builder's are made up). Off by default: every other check keeps the made-up order above.
// The Tonight round's snapshot (tonight-round-world.js: { episodes: [...], cast, decisions, chat }) comes in too, through realSeason().
let REAL = null;
const slugOf = (name) => name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const photoOf = (url) => (url ? (url.startsWith("http") || url.startsWith("/") ? url : `/${url}`) : null);
/**
 * One real-season shape from either loader: real-season.js's load as it is, or the Tonight round's snapshot (episodes an array, cast
 * with photo_url/tribe_name/sort_order, decisions { e, k, n, m, t }, chat as CHAT's rows) made into it. The snapshot has no premiere
 * (`premiere` null: the next episode airs on the coming Wednesday, a finished season's finale last Wednesday), no merge flag (Survivor
 * 51 merged at Ep 7) and no titles; anyone it has no exit for won (the finale's last), and its write-ups show only through the results
 * (`aired`). Idempotent: a loaded season comes back as it is.
 */
function realSeason(real) {
  if (!real || !Array.isArray(real.decisions)) return real;
  const exits = real.decisions.filter((d) => d.k === "elimination");
  const at = (n) => exits.findIndex((d) => d.n === n);
  const order = [...real.cast].sort((a, b) => (at(a.name) < 0 ? 1e3 : at(a.name)) - (at(b.name) < 0 ? 1e3 : at(b.name)) || a.sort_order - b.sort_order);
  const episodes = Math.max(13, ...real.episodes.map((e) => e.number));
  const tribes = [...new Set(real.cast.map((c) => c.tribe_name).filter(Boolean))].map((name) => {
    const t = TRIBES.find((x) => x[1] === name);
    return { key: slugOf(name), name, colour: t?.[2] ?? "#888" };
  });
  const place = new Map(order.map((c, i) => [c.name, order.length - i]));
  return {
    premiere: null, airTime: "20:00", airTz: "America/New_York", episodes, merge: real.merge ?? 7, tribes, aired: true,
    chat: real.chat ?? [],
    cast: [...real.cast].sort((a, b) => a.sort_order - b.sort_order).map((c) => {
      const d = exits[at(c.name)];
      return { name: c.name, photo: photoOf(c.photo_url), tribe: c.tribe_name ? slugOf(c.tribe_name) : null, out: d?.e ?? episodes, method: d?.m || "Sole Survivor", place: place.get(c.name) };
    }),
    events: real.decisions.filter((d) => d.k === "event" && d.t).map((d) => [d.e, d.n, d.t]),
    recaps: Array.from({ length: episodes }, (_, i) => {
      const e = real.episodes.find((x) => x.number === i + 1);
      return { number: i + 1, title: e?.title ?? null, headline: e?.headline ?? null, summary: e?.summary ?? null, runtime: e?.runtime_min ?? null };
    }),
  };
}
const billed = () => {
  const by = REAL.tribes.map((t) => REAL.cast.filter((c) => c.tribe === t.key));
  const out = [];
  for (let i = 0; out.length < REAL.cast.length; i++) for (const t of by) if (t[i]) out.push(t[i]);
  return out;
};
const castOf = () => REAL ? billed().map((c) => ({ name: c.name, photo: c.photo, tribe: REAL.tribes.find((t) => t.key === c.tribe)?.name ?? null })) : [...FACES.map((slug) => ({ name: nameOf(slug), photo: `/landing/survivor-51/${slug}.jpg` })), ...MORE.slice(0, Math.max(0, EPISODES + 1 - FACES.length)).map((name) => ({ name, photo: null }))];
const dataOf = () => {
  if (REAL) {
    const n = REAL.cast.length;
    return {
      id: "zt-nd", showId: SHOW, showName: "ZT Survivor", seasonName: "ZT Survivor 51", episodeCount: EPISODES, mergeEpisode: REAL.merge ?? undefined,
      episodeTitles: REAL.recaps.map((e) => e.title ?? ""),
      players: ["alex", "riley", "jordan", "sam"].map((key) => ({ key, name: key, color: "#888" })),
      groups: REAL.tribes.map((t) => ({ key: t.key, name: t.name, color: t.colour })),
      castaways: billed().map((c, i) => ({ key: `k${i}`, name: c.name, placement: n + 1 - c.place, photoUrl: c.photo, groupKey: c.tribe, exitEpisode: c.out, exitMethod: c.method })),
    };
  }
  const cast = castOf();
  return {
    id: "zt-nd", showId: SHOW, showName: "ZT Survivor", seasonName: "ZT Survivor 51", episodeCount: EPISODES,
    players: ["alex", "riley", "jordan", "sam"].map((key) => ({ key, name: key, color: "#888" })),
    groups: TRIBES.map(([key, name, color]) => ({ key, name, color })),
    castaways: cast.map((c, i) => ({
      key: `k${i}`, name: c.name, placement: i + 1, photoUrl: c.photo, groupKey: TRIBES[i % 3][0],
      exitEpisode: Math.min(i + 1, EPISODES),
      exitMethod: i === cast.length - 1 ? "Sole Survivor" : FINALISTS && i >= cast.length - 3 ? "Lost Final Tribal (Jury Vote)" : "Voted Out",
    })),
  };
};

// The zt Traitors' cast (step 3's stats guard), made-up people: its wiki-style cast carries the faction as a tribe,
// as Traitors 5's real one does. Episode 1: Hana and Ivo are the Traitors, Bea is murdered; episode 2: Ivo is
// banished, Hana (still in) votes out her fellow Traitor, Cal wins a shield; episode 3: nothing riley (on 2) may see.
const TRAITORS_CAST = ["Ada Moss", "Bea Lund", "Cal Ortiz", "Dev Rao", "Eli Park", "Fay Quinn", "Gus Hale", "Hana Kim", "Ivo Petrov", "Jo Wren"];
const TRAITOR = new Set(["Hana Kim", "Ivo Petrov"]);
const TRAITORS_RESULTS = [
  [1, "role", "Hana Kim", "Traitor", ""], [1, "role", "Ivo Petrov", "Traitor", ""],
  [1, "elimination", "Bea Lund", "Murdered", ""],
  ...TRAITORS_CAST.filter((n) => n !== "Bea Lund").map((n) => [1, "event", n, "", "zeroVotes"]),
  [2, "elimination", "Ivo Petrov", "Banished", ""],
  [2, "event", "Hana Kim", "", "turnedOnTraitor"], [2, "event", "Cal Ortiz", "", "shieldWon"], [2, "event", "Dev Rao", "", "survivedRoundTable"],
  [3, "elimination", "Cal Ortiz", "Murdered", ""], [3, "event", "Eli Park", "", "shieldWon"],
];

/** A built game on the real season (`real`): each episode's events the research's accepted ones through the results (the next one
 *  open, with none), and no side bets. */
function realize(state) {
  if (!REAL) return state;
  const id = new Map(state.castaways.map((c) => [c.name, c.id]));
  for (const ep of state.episodes) {
    ep.bets = [];
    ep.scoringEvents = REAL.events.filter(([n, who]) => n === ep.number && n <= CURSOR && id.has(who)).map(([n, who, type], i) => ({ id: `real_sev_${n}_${i}`, type, castawayId: id.get(who) }));
  }
  return state;
}

/** A season's accepted results, as an admin's review leaves them (season_decisions), from a league's episodes: a night's exits in the
 *  order they went (the season's order is the order it had them, so a shared vote's places are its league's), the merge's moves, and
 *  whether an episode came after it. */
function decisionsFrom(state) {
  const by = new Map(state.castaways.map((c) => [c.id, c]));
  const name = (id) => by.get(id)?.name;
  const tribe = new Map((state.tribes || []).map((t) => [t.id, t.name]));
  const went = (e) => by.get(e.castawayId)?.placementOrder ?? 0;
  return state.episodes.flatMap((ep) => [
    ...[...(ep.events || [])].sort((a, b) => went(a) - went(b)).map((e) => [ep.number, "elimination", name(e.castawayId), e.method, "", !!ep.postMerge]),
    ...(ep.groups || []).map((g) => [ep.number, "group", name(g.castawayId), tribe.get(g.tribeId) ?? "", "", !!ep.postMerge]),
    ...(ep.scoringEvents || []).map((e) => [ep.number, "event", name(e.castawayId), "", e.type, !!ep.postMerge]),
  ]);
}

/** Each game's people as the season's rows, as a game started on an approved cast has them (seasonCastId): what's stamped from the season
 *  (a crew's job, what someone goes by, the merge) reaches them. Again after more games are made: anyone linked stays as they are. */
async function linkCast(pool, seasonId) {
  await pool.query(
    `UPDATE leagues l SET state = jsonb_set(l.state, '{castaways}', (SELECT jsonb_agg(COALESCE((SELECT jsonb_strip_nulls(jsonb_build_object('seasonCastId', sc.id, 'goesBy', sc.goes_by)) FROM season_cast sc WHERE sc.season_id = $1 AND sc.name = c->>'name'), '{}'::jsonb) || c ORDER BY i)
        FROM jsonb_array_elements(l.state->'castaways') WITH ORDINALITY x(c, i)))
      WHERE l.slug LIKE 'zt-nd-%' AND l.state->'settings'->>'showId' = $2 AND jsonb_array_length(COALESCE(l.state->'castaways', '[]'::jsonb)) > 0`,
    [seasonId, SHOW]
  );
}

async function insertResults(pool, seasonId, rows) {
  for (const [n, kind, who, method, eventType, postMerge = false] of rows) {
    await pool.query(
      `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, post_merge, status, from_research, decided_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'accepted', true, now()) ON CONFLICT DO NOTHING`, // (a real season's can say one thing of somebody twice)
      [seasonId, n, kind, who, method, eventType, postMerge]
    );
  }
}
const LEAGUES = [
  ["outlast", "zt-nd-outlast", "Couch Cup", "classic-draft"],
  ["lineup", "zt-nd-lineup", "Lineup League", "active-roster"],
  ["pool", "zt-nd-pool", "Pool Party", "pickem"],
];

async function down(pool) {
  const { rows: users } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const userIds = users.map((u) => u.id);
  // Couches the fixture or a check made: on zt-nd leagues, or made by zt_nd people, with nobody else on them.
  const { rows: couches } = await pool.query(
    `SELECT c.id FROM couches c
      WHERE (c.created_by = ANY($1::text[]) OR c.id IN (SELECT couch_id FROM leagues WHERE slug LIKE 'zt-nd-%'))
        AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND NOT (m.user_id = ANY($1::text[])))`,
    [userIds]
  );
  // Games a check started in the new design (step 10 part 2b) are named like any game; they're zt_nd people's.
  const { rows: groups } = await pool.query(`SELECT DISTINCT group_id FROM leagues WHERE (slug LIKE 'zt-nd-%' OR created_by = ANY($1::text[])) AND group_id IS NOT NULL`, [userIds]);
  // The desk's history (step 6b part 2) names what it changed by id, with no foreign key: the fixture's seasons, their
  // rulebooks, results and cast, its couches, and anything zt_nd people changed.
  await pool.query(
    `DELETE FROM admin_changes WHERE user_id = ANY($1::text[]) OR entity_id = ANY($2::text[]) OR entity_id IN (
       SELECT ss.id::text FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug IN ($3, $4)
       UNION SELECT r.id::text FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug IN ($3, $4)
       UNION SELECT d.id::text FROM season_decisions d JOIN show_seasons ss ON ss.id = d.season_id JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug IN ($3, $4)
       UNION SELECT c.id::text FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug IN ($3, $4))`,
    [userIds, couches.map((c) => c.id), SHOW, TRAITORS]
  );
  await pool.query(`DELETE FROM leagues WHERE slug LIKE 'zt-nd-%' OR created_by = ANY($1::text[])`, [userIds]); // memberships and Recent changes cascade
  // Questions Backstage parked for Ask an AI (they'd only lose their author with the users, and expire in a week).
  await pool.query(`DELETE FROM ai_briefs WHERE created_by = ANY($1::text[])`, [userIds]);
  // Problems zt_nd people reported from Settings (step 15 part 1): a report keeps its username when its account goes.
  await pool.query(`DELETE FROM issue_reports WHERE user_id = ANY($1::text[]) OR username LIKE 'zt\\_nd\\_%'`, [userIds]);
  if (groups.length) await pool.query(`DELETE FROM league_groups WHERE id = ANY($1::uuid[])`, [groups.map((g) => g.group_id)]);
  if (couches.length) await pool.query(`DELETE FROM couches WHERE id = ANY($1::uuid[])`, [couches.map((c) => c.id)]);
  await pool.query(`DELETE FROM shows WHERE slug IN ($1, $2)`, [SHOW, TRAITORS]); // seasons and follows go with them
  // Shows zt_nd people added (step 10's Add a show: from a check's stand-in listings, fake-listings.js, or by name).
  await pool.query(`DELETE FROM shows WHERE slug LIKE 'zt-%' AND (created_by = ANY($1::text[]) OR (tvmaze_id >= 990000 AND tvmaze_id < 1000000))`, [userIds]);
  // Their rules, kept as a stored format too when Make it a game set one up (step 10 part 2a; its rulebook and cast went
  // with the season).
  await pool.query("DELETE FROM show_formats WHERE id LIKE 'made-zt-%'");
  // A starting point the desk saved from one of its seasons' rulebooks lives in the library, with no season: named for it,
  // or (a shape's, step 10 part 3) for the zt shows it was earned from; and the mirrors older code made of made shows'
  // stored formats (before step 10 part 3 kept them out of the library).
  await pool.query(
    `DELETE FROM rulebooks WHERE owner_kind = 'library' AND (name LIKE 'ZT %' OR parent_id LIKE 'made-zt-%'
       OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(provenance->'shows') = 'array' THEN provenance->'shows' ELSE '[]'::jsonb END) s WHERE s LIKE 'ZT %'))`
  );
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`); // sessions, accounts, follows cascade
}

async function up(pool, { art = false, episodes = 13, through = 5, seen = null, real = null, finalists = false } = {}) {
  await down(pool);
  REAL = realSeason(real);
  if (REAL) episodes = REAL.episodes;
  EPISODES = episodes;
  FINALISTS = finalists;
  CURSOR = through;
  SEEN = seen || (episodes === 13 && through === 5 ? { alex: 5, riley: 5, jordan: 5, sam: 3 } : { alex: through, riley: through, jordan: through, sam: Math.max(0, through - 2) });
  const data = dataOf();
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const users = {};
  for (const who of PEOPLE) {
    users[who] = id();
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, true, $2, $2, now(), now())`,
      [users[who], username(who), `${username(who)}@example.invalid`]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [
      id(), users[who], hash,
    ]);
  }
  // A row of settings each, as somebody has who's changed any: a check can simply UPDATE it.
  await pool.query("INSERT INTO user_settings (user_id) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING", [Object.values(users)]);

  // The episode after the results (Episode 6 by default) airs three days from today at 8 PM Eastern, weekly from the premiere. A real
  // season with no premiere of its own (the snapshot) keeps its day: the next episode airs on the coming Wednesday (today's, before
  // 8 PM), so the finale of a finished one aired last Wednesday. (Today as it is there: the database's own is UTC's, a day on from 7 PM.)
  const TODAY = "(now() AT TIME ZONE 'America/New_York')::date";
  const ahead = REAL && !REAL.premiere ? (3 - new Date().getDay() + 7) % 7 : 3;
  const show = (await one(`INSERT INTO shows (slug, name, created_by) VALUES ($1, 'ZT Survivor', $2) RETURNING id`, [SHOW, users.alex])).id;
  const season = (await one(
    `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
     VALUES ($1, 51, 'ZT Survivor 51', 'airing', ${TODAY} + $4::int - $3::int, '20:00', 'America/New_York', 90, $2) RETURNING id`,
    [show, EPISODES, 7 * CURSOR, ahead]
  )).id;
  // The real season (`real`): its own premiere and hour, and its episodes' titles and write-ups (shown once someone's seen one; the
  // snapshot's, `aired`, only through the results, as the season would hold them).
  if (REAL) {
    await pool.query("UPDATE show_seasons SET premiere_date = COALESCE($2::date, premiere_date), air_time = $3, air_tz = $4 WHERE id = $1", [season, REAL.premiere, REAL.airTime, REAL.airTz]);
    for (const e of REAL.recaps) {
      const shown = !REAL.aired || e.number <= CURSOR;
      await pool.query("INSERT INTO season_episodes (season_id, number, title, headline, summary, summary_at, runtime_min, source) VALUES ($1, $2, $3, $4, $5, CASE WHEN $5::text IS NULL THEN NULL ELSE now() END, $6, 'research')", [
        season, e.number, e.title, shown ? e.headline : null, shown ? e.summary : null, e.runtime ?? null,
      ]);
    }
  }
  const traitorsShow = (await one(`INSERT INTO shows (slug, name, format, created_by) VALUES ($1, 'ZT Traitors', 'traitors', $2) RETURNING id`, [TRAITORS, users.alex])).id;
  const traitorsSeason = (await one(
    `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time) VALUES ($1, 5, 'airing', ${TODAY} - 20, '21:00') RETURNING id`,
    [traitorsShow]
  )).id;

  // The couch, as 0101 makes one from a linked group with no name: the show and season, its maker the owner.
  const couch = (await one(`INSERT INTO couches (name, created_by) VALUES ('ZT Survivor 51', $1) RETURNING id`, [users.alex])).id;
  const group = (await one(`INSERT INTO league_groups (created_by) VALUES ($1) RETURNING id`, [users.alex])).id;
  const leagues = {};
  const build = (type, players) => {
    const state = realize(JSON.parse(JSON.stringify(buildDemoState({ ...data, players: players.map((key) => ({ key, name: key, color: "#888" })) }, type, CURSOR))));
    S.migrateLeagueState(state);
    state.settings.showId = SHOW;
    state.settings.wikiSeason = 51;
    return state;
  };
  const insertLeague = async (slug, name, state, groupId, pos, couchId) =>
    (await one(
      `INSERT INTO leagues (name, slug, join_code, state, created_by, group_id, group_position, couch_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [name, slug, slug.replace(/[^a-z]/g, "").slice(4, 10).toUpperCase().padEnd(6, "O"), JSON.stringify(state), users.alex, groupId, pos, couchId]
    )).id;
  for (const [i, [key, slug, name, type]] of LEAGUES.entries()) {
    const state = build(type, ["alex", "riley", "jordan", "sam"]);
    leagues[key] = await insertLeague(slug, name, state, group, i, couch);
    for (const [j, who] of ["alex", "riley", "jordan", "sam"].entries()) {
      const role = who === "alex" ? "commissioner" : who === "riley" && key === "lineup" ? "admin" : "member";
      await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)`, [
        leagues[key], users[who], state.players[j].id, role, SEEN[who],
      ]);
    }
  }
  for (const who of ["alex", "riley", "jordan", "sam"]) {
    await pool.query(`INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)`, [couch, users[who], who === "alex" ? "owner" : "member"]);
    await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)`, [users[who], season, SEEN[who]]);
  }
  // The season's cast and its accepted results through episode 5 (the stats count these: season-stats.ts), from the
  // lineup league's own, so both agree. Results by leagues (the column's default), so no league is synced from them.
  const lineupState = (await one(`SELECT state FROM leagues WHERE id = $1`, [leagues.lineup])).state;
  for (const [i, c] of castOf().entries()) {
    await pool.query(`INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order, goes_by) VALUES ($1, $2, $3, $4, $5, $6)`, [
      season, c.name, REAL ? c.tribe : TRIBES[i % 3][1], c.photo, i, REAL?.cast.find((x) => x.name === c.name)?.goesBy ?? null,
    ]);
  }
  await pool.query(`UPDATE show_seasons SET cast_approved_at = now() WHERE id = $1`, [season]);
  await insertResults(pool, season, decisionsFrom(lineupState));
  for (const [i, who] of TRAITORS_CAST.entries()) {
    await pool.query(`INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, $2, $3, $4)`, [traitorsSeason, who, TRAITOR.has(who) ? "Traitor" : "Faithful", i]);
  }
  await pool.query(`UPDATE show_seasons SET cast_approved_at = now() WHERE id = $1`, [traitorsSeason]);
  await insertResults(pool, traitorsSeason, TRAITORS_RESULTS);

  await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 2)`, [users.riley, traitorsSeason]);
  await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through, private) VALUES ($1, $2, 4, true)`, [users.jordan, traitorsSeason]);

  // A league outside the group on the same season, on a couch of its own: alex runs it, casey plays.
  const extraCouch = (await one(`INSERT INTO couches (name, created_by) VALUES ('ZT Extra', $1) RETURNING id`, [users.alex])).id;
  const extraState = build("pickem", ["alex", "casey"]);
  leagues.extra = await insertLeague("zt-nd-extra", "ZT Extra", extraState, null, null, extraCouch);
  for (const [j, who] of ["alex", "casey"].entries()) {
    await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, 5)`, [
      leagues.extra, users[who], extraState.players[j].id, who === "alex" ? "commissioner" : "member",
    ]);
    await pool.query(`INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)`, [extraCouch, users[who], who === "alex" ? "owner" : "member"]);
  }
  await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 5)`, [users.casey, season]);
  await linkCast(pool, season);

  await seedChat(pool, { couch, season, traitorsSeason, leagues, users });

  console.log(`[zt] up: sign in as ${PEOPLE.map(username).join(" / ")} (password ${PASSWORD}); couch "ZT Survivor 51", 3 linked leagues, episode ${CURSOR + 1} in 3 days`);
  // Bingo's squares (docs/PLAN-bingo-bank.md): a season bank of eight, so every card has the same eight in its own places and two
  // people can back each other up on any square. A check that wants other banks files its own (bingo-fixture.js).
  await require("./bingo-fixture").up(pool, season, null, { likely: 3, maybe: 4, longshot: 1 });

  // Opt-in show art (fixture-art.js): the real Survivor's and Traitors' art from the local database, for a design round's frames.
  if (art) {
    const dress = require("./fixture-art");
    await dress.borrow(pool, SHOW, "survivor");
    await dress.borrow(pool, TRAITORS, "the-traitors-us");
  }
  return { couchId: couch, extraCouchId: extraCouch, seasonId: season, traitorsSeasonId: traitorsSeason, groupId: group, leagues, users };
}

// The couch's chat: [where, who, type, text, episode (whose airtime it's timed from; null for now), offset].
const CHAT = [
  ["outlast", "riley", "message", "Carter is running this camp already", 4, "-1 day"],
  ["lineup", "jordan", "message", "tribal is going to be chaos", 4, "-2 hours"],
  ["pool", "riley", "message", "THAT blindside. I had Brady in my Pool", 4, "40 minutes"],
  ["outlast", "riley", "reveal", "riley revealed episode 4", 4, "1 day"],
  ["lineup", "jordan", "reveal", "jordan revealed episode 4", 4, "1 day 2 hours"],
  ["outlast", "sam", "message", "who are we starting this week", 5, "-1 day"],
  ["outlast", "riley", "message", "Carter, Mike, Danny. Not telling you why.", 5, "-3 hours"],
  ["lineup", "jordan", "message", "that vote was cold", 5, "50 minutes"],
  ["pool", "riley", "message", "called it. Carter was never safe", 5, "55 minutes"],
  ["outlast", "riley", "reveal", "riley revealed episode 5", 5, "12 hours"],
  ["lineup", "jordan", "reveal", "jordan revealed episode 5", 5, "14 hours"],
  ["outlast", "jordan", "message", "anyone rewatching before Tuesday?", null, "-2 hours"],
];
// The Traitors, which the couch watches without a game: riley is on 2, jordan on 4.
const TRAITORS_CHAT = [
  ["riley", "the castle looks unreal this season", 2, "-2 days"],
  ["jordan", "that round table was brutal", 3, "1 hour"],
  ["jordan", "no way the shield goes to Eli again", 3, "2 days"],
];

async function seedChat(pool, { couch, season, traitorsSeason, leagues, users }) {
  // When episode n airs, from the season's own schedule (weekly from the premiere, as schedule.ts works it out).
  const at = `CASE WHEN $2::int IS NULL THEN now() ELSE (((premiere_date + ($2::int - 1) * 7) + air_time) AT TIME ZONE air_tz) END + $3::interval`;
  const ids = [];
  // The real season (`real`): its fill's lines, each about what the research says happened in its episode, through the results
  // and the next episode's before-airing ones (never the made-up CHAT above, whose blindsides didn't happen).
  const lines = Array.isArray(REAL?.chat)
    ? REAL.chat
    : REAL
    ? Object.entries(REAL.chat ?? {}).filter(([n]) => +n <= CURSOR + 1).flatMap(([n, rows]) => rows.filter((r) => +n <= CURSOR || r[3].startsWith("-")).map(([where, who, type, text, offset]) => [where, who, type, text, +n, offset]))
    : CHAT;
  for (const [where, who, type, text, n, offset] of lines) {
    const { rows } = await pool.query(
      // On its game, and on its couch and season too, as migration 0510 leaves one from before.
      `INSERT INTO chat_messages (league_id, user_id, author_name, type, text, created_at, couch_id, season_id)
       SELECT $4, $5, $6, $7, $8, ${at}, $9, $1 FROM show_seasons WHERE id = $1 RETURNING id`,
      [season, n, offset, leagues[where], users[who], who, type, text, couch]
    );
    ids.push(rows[0].id);
  }
  const react = (i, who, emoji) => ids[i] && pool.query(`INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)`, [ids[i], users[who], emoji]);
  await react(0, "jordan", "😂");
  await react(0, "sam", "😂");
  await react(2, "jordan", "😮");
  for (const [who, text, n, offset] of TRAITORS_CHAT) {
    await pool.query(
      `INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at)
       SELECT $4, $1, $5, $6, 'message', $7, ${at} FROM show_seasons WHERE id = $1`,
      [traitorsSeason, n, offset, couch, users[who], who, text]
    );
  }
}

/**
 * More games on the fixture's couch, each { slug, name, type, players, commissioner }: a demo season of the type ("classic-draft",
 * "active-roster" or "pickem") through the fixture's last results for the players named (new-fixture's people), revealed as each
 * has on the Weekly Lineup, not linked to the group. Slugs must start zt-nd- (down() takes them with the rest); one that's there
 * already is made again. Needs up() first. Resolves their league ids, in order. (sideGame; night-fixture.js --extra: a couch with
 * more games than three.)
 */
async function moreGames(pool, games) {
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const lineup = await one(`SELECT couch_id FROM leagues WHERE slug = 'zt-nd-lineup'`);
  if (!lineup) throw new Error("new-fixture.js isn't up");
  // The season's shape as it is in the database (another process's up() may have made it longer: short-games-fixture.js).
  const season = await one(`SELECT ss.episode_count FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1`, [SHOW]);
  const lineupState = (await one(`SELECT state FROM leagues WHERE slug = 'zt-nd-lineup'`)).state;
  EPISODES = season.episode_count;
  CURSOR = S.SpoilerLogic.latestWithResults(lineupState);
  const marks = (await pool.query(`SELECT u.username, m.results_seen_through FROM league_memberships m JOIN "user" u ON u.id = m.user_id JOIN leagues l ON l.id = m.league_id WHERE l.slug = 'zt-nd-lineup'`)).rows;
  SEEN = Object.fromEntries(marks.map((r) => [r.username.slice(6), r.results_seen_through]));
  const data = dataOf();
  const out = [];
  // `bots`: that many computer players besides the people (no accounts, automated seats: story-tonight-night.js's big game);
  // `last`: that person sits in the seat the engine ranks last (the rest keep their order); `span`: [from, to], a game over those
  // episodes only (a quick game: [6, 6]).
  for (const { slug, name, type, players, commissioner, joinCode, bots = 0, last = null, span = null } of games) {
    if (!/^zt-nd-[a-z0-9-]+$/.test(slug)) throw new Error(`a game's slug starts zt-nd-: ${slug}`);
    await pool.query(`DELETE FROM leagues WHERE slug = $1`, [slug]);
    const ids = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username = ANY($1::text[])`, [players.map(username)])).rows.map((r) => [r.username.slice(6), r.id]));
    const keys = [...players, ...Array.from({ length: bots }, (_, b) => `bot${b + 1}`)];
    const state = realize(JSON.parse(JSON.stringify(buildDemoState({ ...data, players: keys.map((key) => ({ key, name: key, color: "#888" })) }, type, CURSOR))));
    S.migrateLeagueState(state);
    state.settings.showId = SHOW;
    state.settings.wikiSeason = 51;
    if (span) {
      state.settings.startEpisode = span[0];
      state.settings.endEpisode = span[1];
    }
    // Who sits where: seat j is keys[j], unless `last` takes the seat the engine ranks last (swapping with whoever had it).
    const seat = keys.map((_, j) => j);
    if (last && players.includes(last)) {
      const rows = S.computeScores(S.spanView(state));
      const worst = rows.reduce((a, b) => (b.total < a.total ? b : a)).playerId;
      const i = keys.indexOf(last);
      const j = seat.indexOf(state.players.findIndex((p) => p.id === worst));
      [seat[i], seat[j]] = [seat[j], seat[i]];
    }
    const BOT_NAMES = ["Ada", "Max", "Ivy", "Rex", "Zoe", "Kit"];
    keys.forEach((key, k) => {
      const p = state.players[seat[k]];
      if (k < players.length) p.name = key;
      else Object.assign(p, { name: BOT_NAMES[(k - players.length) % BOT_NAMES.length], automated: true, botLevel: "solid" });
    });
    const code = joinCode ?? slug.replace(/[^a-z]/g, "").slice(4, 10).toUpperCase().padEnd(6, "O");
    const leagueId = (await one(`INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, [name, slug, code, JSON.stringify(state), ids[commissioner], lineup.couch_id])).id;
    for (const [j, w] of players.entries()) {
      await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)`, [
        leagueId, ids[w], state.players[seat[j]].id, w === commissioner ? "commissioner" : "member", SEEN[w],
      ]);
    }
    out.push(leagueId);
  }
  return out;
}

/**
 * A game on the fixture's couch that alex doesn't play: "Side Lineup", a Weekly Lineup for riley, jordan and sam (the castaway sheet
 * lists the couch's active games, yours or not: story-person-sheet.js --side-game). Its slug is zt-nd-side, so down() takes it with
 * the rest; sideGame(pool, false) takes it alone. Needs up() first.
 */
async function sideGame(pool, on = true) {
  await pool.query(`DELETE FROM leagues WHERE slug = 'zt-nd-side'`);
  if (!on) return null;
  return (await moreGames(pool, [{ slug: "zt-nd-side", name: "Side Lineup", type: "active-roster", players: ["riley", "jordan", "sam"], commissioner: "riley", joinCode: "SIDEOO" }]))[0];
}

/** The season's shape as the last up() made it (short-games-fixture.js builds its games on it). */
const shape = () => ({ episodes: EPISODES, through: CURSOR, seen: { ...SEEN }, data: dataOf(), SHOW });

/**
 * Research's results that have idols turn up most episodes on the season (found twice an episode, played 1.4 times, Episodes 1 to
 * 5), for a check of what a season's numbers offer: show calls' over/unders need a usual of one an episode or more (BACKLOG 335's
 * review, rule 1). Rows marked zt-often in `sources`; `oftenIdols.undo` removes them (`down` does too, with the season).
 */
async function oftenIdols(pool, seasonId) {
  await oftenIdols.undo(pool, seasonId);
  const { rows } = await pool.query("SELECT DISTINCT castaway_name FROM season_decisions WHERE season_id = $1 AND kind = 'event' ORDER BY 1 LIMIT 4", [seasonId]);
  for (const n of [1, 2, 3, 4, 5])
    for (const [type, times] of [["idolFound", 2], ["idolPlayed", n % 2 ? 1 : 2]])
      for (let i = 0; i < times; i++)
        await pool.query(
          `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, event_type, status, from_research, decided_at, sources) VALUES ($1, $2, 'event', $3, $4, 'accepted', true, now(), '{zt-often}')`,
          [seasonId, n, rows[(n + i) % rows.length].castaway_name, type]
        );
}
oftenIdols.undo = (pool, seasonId) => pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND 'zt-often' = ANY(sources)", [seasonId]);

module.exports = { up, down, linkCast, realSeason, sideGame, moreGames, shape, oftenIdols, PEOPLE, PASSWORD, username, CHAT, TRAITORS_CHAT };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("new-fixture runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  const cmd = process.argv[2];
  (cmd === "up" ? up(pool, { art: process.argv.includes("--art") }) : cmd === "down" ? down(pool).then(() => console.log("[zt] down")) : Promise.reject(new Error("usage: up | down")))
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => pool.end());
}
