// Dev-only test bank: one episode at a time (docs/design-round/step-through-spec.md), someone behind on an airing show. A couch of
// four (zt_st_alex, zt_st_riley, zt_st_jordan, zt_st_sam; password zt-pass-12345) on three shows:
//   ZT Traitors (slug zt-st-traitors), which the couch watches with no game: dressed in The Traitors' real art and Traitors 5's
//     real cast from the local database (names, photos, factions), its first three episodes' results the real ones and the rest
//     made up (one out an episode, in cast order); riley is the viewer behind (through --seen of --aired, --count episodes);
//   ZT Survivor (slug zt-st-survivor), a Weekly Lineup game on the couch (Survivor 51's castaways, the mock's photos), results in
//     through Ep 5 and sam two behind (through 3): a show you play with results waiting;
//   ZT Yacht (slug zt-st-yacht), a crew nobody votes home (the user, 2026-12-22, catching up on Below Deck), which the couch only watches:
//     made-up people and episodes (YACHT below), results for the first few and one firing, a write-up for most, a title for all but one.
//     riley is through --yacht (4), out and still to air as ZT Traitors is.
// The others stand on the ruler: on each show jordan has seen everything, alex one past the viewer.
//
//   node scripts/dev-test/step-fixture.js up [--aired=10 --seen=8 --count=11] [--yacht=4] [--live]   the user's case by default (2026-11-17's Traitors);
//        --live: riley keeps up with ZT Traitors live (keep_up 'ask'), so Tonight's Live card asks instead of the progress control
//        --pool=missing|in: a Survival Pool on ZT Survivor too, sam's pick for Ep 5 not made (open to him until he's watched it), or made
//   node scripts/dev-test/step-fixture.js down
//
// Also a module: `const fx = require("./step-fixture"); const ids = await fx.up(pool, { aired, seen, count })`, resolving
// { couchId, traitorsSeasonId, survivorSeasonId, yachtSeasonId, users: { alex, ... } }; `await fx.down(pool)`. `up` takes down first, so it
// re-runs for another situation (a long season: --aired=20 --seen=12 --count=30). Keyed on zt-st- slugs and zt_st_ usernames, so
// `down` can't touch real data or another fixture's zt rows (zt_nd's couch is new-fixture.js's: this one runs beside it). Refuses a
// non-local database. Used by story-step-through.js.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const PEOPLE = ["alex", "riley", "jordan", "sam"];
const username = (who) => `zt_st_${who}`;
const TRAITORS = "zt-st-traitors";
const SURVIVOR = "zt-st-survivor";
const YACHT = "zt-st-yacht";
// The crew: [name, the mock's face]. The write-ups say Matt; two are called Chris.
const CREW = [
  ["Kerry Hale", "eric-macksoud"], ["Matthew Finch-Barr", "devin-way"], ["Moe Ali", "mike-pinsky"], ["Kaylee Stone", "jenna-doore"],
  ["Alex Wren", "brady-booker"], ["Rosa Lind", "ana-sani"], ["Chris Ames", "carter-krull"], ["Chris Bell", "lewis-kelly"],
];
// Its episodes, what each has for its tile in the comment.
const EPISODES = [
  { title: "All Aboard", events: [["Moe Ali", "guestPraise"]], headline: "Engine trouble put the first charter at risk", summary: "Captain Kerry welcomes a new crew aboard. Moe's dinner is a hit." }, // the standout
  { title: "Pier Pressure", events: [["Rosa Lind", "guestPraise"]], headline: "Kaylee and Matt hit it off", summary: "Rosa charms the guests, and Kaylee and Matt hit it off." },
  { title: "Knots", events: [["Moe Ali", "guestPraise"]], headline: "Moe saved the night", summary: "Moe cooks through a storm while Matt steps up on deck." },
  { title: "Over the Side", nobody: true, headline: "Matt Took Alex's Bosun Position", summary: "Matt went to Captain Kerry about Alex. Matt became bosun, and Alex was offered the lead deckhand position." }, // results that say only nobody left: the headline's person
  { title: "Who's in Charge?", summary: "Matt celebrated becoming bosun by drinking heavily and insulting Kaylee during the crew's night out, leaving her upset. Alex stayed aboard." }, // no results, no headline: the first line's person
  { title: "Dead in the Water", headline: "Engine trouble stops the charter", summary: "The engine failed an hour from port. The guests were not amused." }, // a write-up that names nobody: the title
  { title: "Smoke and Mirrors" }, // no write-up: the title
  { title: "TBA" }, // nothing at all: the episode itself
  { title: "Man Down", out: ["Alex Wren", "Fired"], headline: "Alex was fired", summary: "Captain Kerry fired Alex on the dock." }, // who left
  { title: "Two of a Kind", headline: "Chris cost Kaylee the charter", summary: "Chris forgot the towels again." }, // a name two of them share: never a guess
  { title: "Last Call", headline: "The yacht hit the dock, Kaylee got a pass", summary: "The yacht hit the dock." },
];
const REAL_TRAITORS = { show: "the-traitors-us", season: 5 };
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

// ZT Survivor: Survivor 51's castaways and the mock's photos (public/mock/showcase), as new-fixture.js has them.
const S_EPISODES = 13, S_CURSOR = 5, S_SEEN = 3;
const FACES = [
  "aaliyah-puglia", "alexis-levine", "ana-sani", "brady-booker", "carter-krull", "cristian-chavez", "danny-kilby", "devin-way",
  "eric-macksoud", "jelly-loblack", "jenna-doore", "kristin-flickinger", "lewis-kelly", "linnea-capobianco", "maggie-nestor",
  "mike-pinsky", "ori-jean-charles", "sharonda-cox",
];
const nameOf = (slug) => slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const TRIBES = [["toka", "Toka", "#e0b23a"], ["savu", "Savu", "#9b6bd0"], ["dina", "Dina", "#f3214a"]];
const survivorData = {
  id: "zt-st", showId: SURVIVOR, showName: "ZT Survivor", seasonName: "ZT Survivor 51", episodeCount: S_EPISODES,
  players: PEOPLE.map((key) => ({ key, name: key, color: "#888" })),
  groups: TRIBES.map(([key, name, color]) => ({ key, name, color })),
  castaways: FACES.map((slug, i) => ({
    key: `k${i}`, name: nameOf(slug), placement: i + 1, photoUrl: `/mock/showcase/img/survivor-51/${slug}.jpg`, groupKey: TRIBES[i % 3][0],
    exitEpisode: Math.min(i + 1, S_EPISODES), exitMethod: i === 17 ? "Sole Survivor" : "Voted Out",
  })),
};

function local() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("step-fixture runs against a local database only");
}

async function down(pool) {
  const { rows: users } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_st\\_%'`);
  const userIds = users.map((u) => u.id);
  const { rows: couches } = await pool.query(
    `SELECT c.id FROM couches c WHERE (c.created_by = ANY($1::text[]) OR c.id IN (SELECT couch_id FROM leagues WHERE slug LIKE 'zt-st-%'))
        AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND NOT (m.user_id = ANY($1::text[])))`,
    [userIds]
  );
  await pool.query(`DELETE FROM leagues WHERE slug LIKE 'zt-st-%' OR created_by = ANY($1::text[])`, [userIds]);
  if (couches.length) await pool.query(`DELETE FROM couches WHERE id = ANY($1::uuid[])`, [couches.map((c) => c.id)]);
  await pool.query(`DELETE FROM rulebooks WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1)`, [YACHT]);
  await pool.query(`DELETE FROM shows WHERE slug IN ($1, $2, $3)`, [TRAITORS, SURVIVOR, YACHT]); // seasons, cast, results and follows go with them
  await pool.query(`DELETE FROM show_formats WHERE id = $1`, [YACHT]);
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_st\\_%'`); // sessions, accounts, follows, members cascade
}

/** A weekly season with `aired` episodes out and the next three days away, at 9 PM Eastern. */
const premiere = (aired) => `current_date + 3 - ${7 * aired}`;

/** ZT Yacht: the library's Below Deck rules under its own name, the crew, the episodes, what's known of each. */
async function yachtUp(pool, users, { aired, count, seen }) {
  const { compileRulebook } = require("../../src/lib/game/formats/rulebook-compile.js");
  const { LIBRARY } = require("../../src/lib/game/formats/library/index.js");
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  // (One of the library's moments made a guest's praise, the kind of moment a researched rulebook has.)
  const blocks = JSON.parse(
    JSON.stringify(LIBRARY["below-deck"].blocks).replaceAll('"guestComplaint"', '"guestPraise"').replaceAll('"A guest complains about the service"', '"Received praise from a charter guest"')
  );
  blocks.show = "ZT Yacht";
  const { data } = compileRulebook(blocks, { id: YACHT, reader: "research" });
  const show = (await one(`INSERT INTO shows (slug, name, kind, castaway_term, created_by, set_up_at, format) VALUES ($1, 'ZT Yacht', 'series', 'Crew member', $2, NULL, $3) RETURNING id`, [YACHT, users.alex, YACHT])).id;
  const season = (await one(
    `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, episode_count) VALUES ($1, 13, 'airing', ${premiere(aired)}, '20:00', 'America/New_York', $2) RETURNING id`,
    [show, count]
  )).id;
  const book = (await one(
    `INSERT INTO rulebooks (name, kind, owner_kind, season_id, status, reader, blocks, compiled, compiled_source, aliases, provenance, review_status)
     VALUES ('ZT Yacht 13', 'series', 'season', $1, 'in_force', 'research', $2, $3, 'blocks', '{"events":{},"exits":{}}', '{"from":"made","by":"zt"}', 'reviewed') RETURNING id`,
    [season, JSON.stringify(blocks), JSON.stringify(data)]
  )).id;
  await pool.query("UPDATE show_seasons SET rulebook_id = $1, rulebook_live = true, cast_approved_at = now() WHERE id = $2", [book, season]);
  await pool.query(`INSERT INTO show_formats (id, name, status, proposal, data, approved_at) VALUES ($1, 'ZT Yacht', 'approved', $2, $3, now())`, [YACHT, JSON.stringify({ madeFrom: "rulebook", rulebookId: book }), JSON.stringify(data)]);
  for (const [i, [name, face]] of CREW.entries()) await pool.query(`INSERT INTO season_cast (season_id, name, photo_url, sort_order) VALUES ($1, $2, $3, $4)`, [season, name, `/mock/showcase/img/survivor-51/${face}.jpg`, i]);
  for (const [i, e] of EPISODES.entries()) {
    const n = i + 1;
    if (n > count) break;
    await pool.query(`INSERT INTO season_episodes (season_id, number, title, headline, summary, summary_at, source) VALUES ($1, $2, $3, $4, $5, now(), 'listing')`, [season, n, e.title, e.headline ?? null, e.summary ?? null]);
    if (n > aired) continue;
    const facts = [...(e.events ?? []).map(([who, type]) => ["event", who, null, type]), ...(e.out ? [["elimination", e.out[0], e.out[1], ""]] : e.events || e.nobody ? [["noexit", "", null, ""]] : [])];
    for (const f of facts) await result(pool, season, n, f);
  }
  for (const [who, n] of Object.entries({ riley: seen, sam: seen, alex: Math.min(aired, seen + 3), jordan: aired })) await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)`, [users[who], season, n]);
  return season;
}
/** An accepted result, as an admin's review leaves it: [kind, who, how, event]. */
const result = (pool, season, n, [kind, who, method, event]) =>
  pool.query(
    `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at) VALUES ($1, $2, $3, $4, $5, $6, 'accepted', true, now())`,
    [season, n, kind, who, method ?? "", event ?? ""]
  );

async function up(pool, { aired = 10, seen = 8, count = 11, yacht = 4, art = true, live = false, pool: picks = null } = {}) {
  local();
  if (!(seen >= 0 && seen < aired && aired < count)) throw new Error(`want seen < aired < count (got ${seen}, ${aired}, ${count})`);
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const users = {};
  for (const who of PEOPLE) {
    users[who] = id();
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, now(), now())`,
      [users[who], username(who), `${username(who)}@example.invalid`]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [
      id(), users[who], hash,
    ]);
  }
  const couch = (await one(`INSERT INTO couches (name, created_by) VALUES ('ZT Step', $1) RETURNING id`, [users.alex])).id;
  for (const who of PEOPLE) await pool.query(`INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)`, [couch, users[who], who === "alex" ? "owner" : "member"]);

  // ZT Traitors: the real season's cast, its first episodes' real results, then one out an episode (made up).
  const tShow = (await one(`INSERT INTO shows (slug, name, format, created_by) VALUES ($1, 'ZT Traitors', 'traitors', $2) RETURNING id`, [TRAITORS, users.alex])).id;
  const tSeason = (await one(
    `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, episode_count)
     VALUES ($1, 5, 'airing', ${premiere(aired)}, '21:00', 'America/New_York', $2) RETURNING id`,
    [tShow, count]
  )).id;
  const real = (await pool.query(
    `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = ANY($1) AND ss.season_number = $2`,
    [[REAL_TRAITORS.show, "the-traitors"], REAL_TRAITORS.season] // (a copy of production's slug is the shorter one)
  )).rows[0];
  const cast = real ? (await pool.query(`SELECT name, tribe_name, photo_url, sort_order FROM season_cast WHERE season_id = $1 ORDER BY sort_order`, [real.id])).rows : [];
  if (!cast.length) throw new Error("no Traitors 5 cast in the local database to dress ZT Traitors with");
  for (const c of cast)
    await pool.query(`INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order) VALUES ($1, $2, $3, $4, $5)`, [tSeason, c.name, c.tribe_name, c.photo_url, c.sort_order]);
  await pool.query(`UPDATE show_seasons SET cast_approved_at = now(), cast_tribes_confirmed = true WHERE id = $1`, [tSeason]);
  const realResults = (await pool.query(
    `SELECT episode_number, kind, castaway_name, method, event_type FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, id`,
    [real.id]
  )).rows;
  const realThrough = realResults.reduce((m, r) => Math.max(m, r.episode_number), 0);
  const gone = new Set(realResults.filter((r) => r.kind === "elimination").map((r) => r.castaway_name));
  const traitors = new Set([...cast.filter((c) => c.tribe_name === "Traitor").map((c) => c.name), ...realResults.filter((r) => r.kind === "role").map((r) => r.castaway_name)]);
  const left = cast.map((c) => c.name).filter((n) => !gone.has(n) && !traitors.has(n));
  const rows = realResults.filter((r) => r.episode_number <= aired).map((r) => [r.episode_number, r.kind, r.castaway_name, r.method, r.event_type || ""]);
  for (let n = realThrough + 1; n <= aired && left.length > 2; n++) rows.push([n, "elimination", left.shift(), n % 2 ? "Murdered" : "Banished", ""]);
  for (const [n, kind, who, method, eventType] of rows)
    await pool.query(
      `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'accepted', true, now())`,
      [tSeason, n, kind, who, method, eventType]
    );
  const tMarks = { riley: seen, alex: seen + 1, jordan: aired, sam: aired };
  for (const who of PEOPLE)
    await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through, keep_up) VALUES ($1, $2, $3, $4)`, [users[who], tSeason, tMarks[who], live && who === "riley" ? "ask" : "off"]);

  // ZT Survivor: a Weekly Lineup game on the couch, results in through Ep 5, sam through 3.
  const sShow = (await one(`INSERT INTO shows (slug, name, created_by) VALUES ($1, 'ZT Survivor', $2) RETURNING id`, [SURVIVOR, users.alex])).id;
  const sSeason = (await one(
    `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
     VALUES ($1, 51, 'ZT Survivor 51', 'airing', ${premiere(S_CURSOR)}, '20:00', 'America/New_York', 90, $2) RETURNING id`,
    [sShow, S_EPISODES]
  )).id;
  const sMarks = { sam: S_SEEN, alex: S_SEEN + 1, jordan: S_CURSOR, riley: S_CURSOR };
  const game = async (type, name, slug, change = () => {}) => {
    const state = JSON.parse(JSON.stringify(buildDemoState(survivorData, type, S_CURSOR)));
    S.migrateLeagueState(state);
    state.settings.showId = SURVIVOR;
    state.settings.wikiSeason = 51;
    change(state);
    const id = (await one(`INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, [name, slug, slug.replace(/-/g, "").slice(0, 6).toUpperCase(), JSON.stringify(state), users.alex, couch])).id;
    for (const [j, who] of PEOPLE.entries())
      await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)`, [
        id, users[who], state.players[j].id, who === "alex" ? "commissioner" : "member", sMarks[who],
      ]);
    return { id, state };
  };
  const { id: league, state } = await game("active-roster", "Lineup League", "zt-st-lineup");
  if (picks)
    await game("pickem", "Pool Party", "zt-st-pool", (st) => {
      const sam = st.players[PEOPLE.indexOf("sam")].id;
      const five = st.episodes.find((e) => e.number === S_SEEN + 2);
      if (picks === "missing") five.picks = five.picks.filter((p) => p.playerId !== sam);
    });
  for (const who of PEOPLE) await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)`, [users[who], sSeason, sMarks[who]]);
  for (const [i, slug] of FACES.entries())
    await pool.query(`INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order) VALUES ($1, $2, $3, $4, $5)`, [
      sSeason, nameOf(slug), TRIBES[i % 3][1], `/mock/showcase/img/survivor-51/${slug}.jpg`, i,
    ]);
  await pool.query(`UPDATE show_seasons SET cast_approved_at = now() WHERE id = $1`, [sSeason]);
  const name = new Map(state.castaways.map((c) => [c.id, c.name]));
  for (const ep of state.episodes)
    for (const e of ep.events || [])
      await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at)
         VALUES ($1, $2, 'elimination', $3, $4, '', 'accepted', true, now())`,
        [sSeason, ep.number, name.get(e.castawayId), e.method]
      );

  const ySeason = await yachtUp(pool, users, { aired, count, seen: yacht });
  if (art) {
    const dress = require("./fixture-art");
    await dress.borrow(pool, TRAITORS, REAL_TRAITORS.show);
    await dress.borrow(pool, SURVIVOR, "survivor");
    await dress.borrow(pool, YACHT, "below-deck");
  }
  return { couchId: couch, traitorsSeasonId: tSeason, survivorSeasonId: sSeason, yachtSeasonId: ySeason, leagueId: league, users };
}

module.exports = { up, down, result, PEOPLE, PASSWORD, username };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => Number(args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
  local();
  const pool = new Pool({ connectionString: DB });
  (async () => {
    if (args[0] === "down") {
      await down(pool);
      console.log("[zt-st] down");
    } else {
      const ids = await up(pool, { aired: opt("aired", 10), seen: opt("seen", 8), count: opt("count", 11), yacht: opt("yacht", 4), art: !args.includes("--no-art"), live: args.includes("--live"), pool: args.find((a) => a.startsWith("--pool="))?.slice(7) ?? null });
      console.log(`[zt-st] up: sign in as ${PEOPLE.map(username).join(" / ")} (password ${PASSWORD}); ZT Traitors ${ids.traitorsSeasonId}, ZT Survivor ${ids.survivorSeasonId}, ZT Yacht ${ids.yachtSeasonId}`);
    }
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
