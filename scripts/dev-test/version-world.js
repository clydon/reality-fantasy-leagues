// The version checks' own world (card-versions.js for 0480, room-versions.js for 0479): zt- rows made inside the caller's transaction,
// which rolls them back, so a check writes only rows it made and reads nothing of anyone's (CLAUDE.md: a test keys its rows on zt- and
// never touches real accounts or leagues). Two people (a plays one game; b plays three and runs the first), a show with two seasons, a
// couch with both on it, three games on the first season (the first and third on the couch) and an accepted research result on it.
// Each set of ids is made in descending order, so a query that reads rows as they lie reads them out of order (the ordering check
// needs that). `strayWrites` lists what the transaction wrote outside the world: a check passes only when there's nothing.
//   const w = await versionWorld(c);
//   ... the checks, on w's rows ...
//   check(!(await strayWrites(c, w)).length, "touches nothing outside its own zt- rows");
const crypto = require("crypto");

/** Ids made in descending order (each set inserted in that order). */
const descending = (n) => Array.from({ length: n }, () => crypto.randomUUID()).sort().reverse();

async function versionWorld(c) {
  const tag = crypto.randomBytes(4).toString("hex");
  const a = `zt-v-${tag}-a`;
  const b = `zt-v-${tag}-b`;
  await c.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'zt a', $2, false), ($3, 'zt b', $4, false)`, [a, `${a}@zt.invalid`, b, `${b}@zt.invalid`]);
  const slug = `zt-v-${tag}`;
  const show = (await c.query("INSERT INTO shows (slug, name) VALUES ($1, 'zt versions') RETURNING id", [slug])).rows[0].id;
  const [season, season2] = descending(2);
  await c.query("INSERT INTO show_seasons (id, show_id, season_number) VALUES ($1, $3, 1), ($2, $3, 2)", [season, season2, show]);
  const couch = (await c.query("INSERT INTO couches (name) VALUES ('zt versions') RETURNING id")).rows[0].id;
  await c.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'member')", [couch, a, b]);
  const games = descending(3);
  const state = JSON.stringify({ settings: { showId: slug, wikiSeason: 1 } });
  for (const [i, id] of games.entries()) {
    await c.query("INSERT INTO leagues (id, name, slug, join_code, state, created_by, couch_id) VALUES ($1, 'zt versions', $2, $3, $4, $5, $6)", [
      id,
      `${slug}-${i + 1}`,
      `ZT${tag}${i + 1}`,
      state,
      b,
      i === 1 ? null : couch,
    ]);
  }
  const [league, other, third] = games;
  await c.query(
    `INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $4, 'p-a', 'member'), ($1, $5, 'p-b', 'commissioner'),
                                                                           ($2, $5, 'p-b', 'member'), ($3, $5, 'p-b', 'member')`,
    [league, other, third, a, b]
  );
  await c.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status) VALUES ($1, 1, 'event', 'zt', '', 'zt', 'accepted')", [season]);
  return { tag, slug, show, season, season2, num: 1, couch, league, other, third, games, user: a, seat: "p-a", runner: b, users: [a, b] };
}

/**
 * What this transaction wrote (rows whose xmin is its own) outside the world: games, seasons, people and couches, their versions and
 * rooms, cards and kept marks. Concurrent writes by anyone else carry their own transaction's id, so they're never counted. Each
 * "table id" written that isn't the world's.
 */
async function strayWrites(c, w) {
  // A version check made rows the world's (its sports games are provider 'zt'): anything else written here is someone else's.
  const leagues = w.games.concat(w.extraLeagues ?? []);
  const seasons = [w.season, w.season2].concat(w.extraSeasons ?? []);
  const zero = "00000000-0000-0000-0000-000000000000";
  const checks = [
    ["leagues", "id::text", leagues],
    ["league_memberships", "league_id::text", leagues],
    ["league_versions", "league_id::text", leagues],
    ["game_cards", "league_id::text", leagues],
    ["show_seasons", "id::text", seasons],
    ["season_versions", "season_id::text", seasons],
    ["shows", "id::text", [w.show]],
    ["couches", "id::text", [w.couch]],
    ["couch_members", "couch_id::text", [w.couch]],
    ['"user"', "id", w.users],
    ["user_versions", "user_id", w.users],
    ["user_settings", "user_id", w.users],
    ["show_follows", "user_id", w.users],
    ["season_marks", "user_id", w.users],
    ["room_versions", "season_id::text", seasons],
    ["room_versions", "couch_id::text", [w.couch, zero]],
  ];
  const out = [];
  for (const [table, col, ok] of checks) {
    if (!(await c.query("SELECT to_regclass($1) AS t", [table])).rows[0].t) continue;
    const { rows } = await c.query(`SELECT ${col} AS id FROM ${table} WHERE xmin = pg_current_xact_id()::xid AND NOT (${col} = ANY($1::text[]))`, [ok]);
    for (const r of rows) out.push(`${table} ${r.id}`);
  }
  return out;
}

module.exports = { versionWorld, strayWrites };
