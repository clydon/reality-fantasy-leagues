// Dev-only: the couch of game-types-world.js as a couch that talks (lane 7 part 20), whatever its size (`--people=4|8|12` there): the
// world's games have everyone level and silent, so nothing that lists people outside a game (Tonight's faces on the episodes, its lines
// under them, the couch's chat, its GIFs, the watch along's chat and who's on it) had a frame with twelve of them.
//   marks   where each of them is: five level with alex, then one, two and four episodes back, and one who doesn't share it (at four:
//           sam two back, as the world leaves it); `--level` leaves everyone level but sam
//   chat    lines on the couch's chat from all of them since the last episode, their reveals of it, and reactions
//   gifs    a GIF for the last episode from whoever has seen it (plain coloured tiles with a word)
//           (`--mine`: alex's too, so the sheet shows everyone's)
//   watch   what each of them said along the next episode in its first 14 minutes, and everyone but the last three on it now
//   plan    (`--plan`) the next episode live, together: all but the fourth (out) and the last (asked nothing yet) in
//   aired   (`--aired`) the next episode is out since yesterday: two have seen it, three are watching it now
//
//   node scripts/dev-test/couch-night.js up [--level] [--plan] [--aired] [--mine]     after game-types-world.js up (reads its world.json)
//   node scripts/dev-test/couch-night.js now [--at=14]                       everyone on it sits near that minute again (their clocks run)
//
// zt_nd rows only, on a local database; they go with the world's own down (its users, couch and season). One world at a time.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const DB = process.env.AUTH_DATABASE_URL || "";
const TILES = [["OMG", "#e56b9f", "#8f3a6a"], ["Slow clap", "#ffc531", "#b07d10"], ["I knew it", "#35b5a5", "#16665c"], ["Nope", "#f2545b", "#7a1d22"], ["Popcorn", "#f2804b", "#8a3f17"], ["Crying", "#5089c9", "#22466e"], ["Plot twist", "#a76bb0", "#4d2a57"], ["Iconic", "#9a94a8", "#4d4858"]];
// (A GIF's picture is KLIPY's or, in dev, one this machine serves: episode-gifs.ts. The app serves these from public/test-art, ignored.)
const BASE = process.env.BASE || "http://localhost:3027";
const ART = path.join(__dirname, "..", "..", "public", "test-art");
const tile = ([word, a, b]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150" viewBox="0 0 200 150"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="200" height="150" fill="url(#g)"/><text x="100" y="84" font-family="Arial" font-weight="800" font-size="26" fill="#fff" text-anchor="middle">${word}</text></svg>`;
  const file = `zt-gif-${word.toLowerCase().replace(/[^a-z]+/g, "-")}.svg`;
  fs.mkdirSync(ART, { recursive: true });
  fs.writeFileSync(path.join(ART, file), svg);
  return { id: `zt${word.toLowerCase().replace(/[^a-z]+/g, "")}`, url: `${BASE}/test-art/${file}`, w: 200, h: 150, title: word };
};
/** What's said on the couch's chat, oldest first, and along the episode by minute. */
const SAID = ["Anyone watching live next week?", "I called that vote from minute one", "My lineup is in pieces", "Did not see that coming at all", "He had the numbers and still went home", "Wait, who found it?", "That challenge was the best one yet", "I'm two behind, no spoilers please", "Snacks at mine for the next one", "I'd have kept my mouth shut at that camp", "Okay that was a good episode", "Who do we think goes next?"];
const ALONG = ["Here we go", "That recap was brutal", "He looks so sure of himself", "Somebody tell her", "Oh no", "They are NOT going to like this", "The music just changed", "Called it", "Look at his face", "Is that an idol?", "This boat again", "I'd eat the rice too", "She's playing everybody", "Wait, what did he say?"];

const readWorld = () => JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));

/** The couch's players in their order (alex first), with their names. */
async function people(pool, w) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.username FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 AND u.username LIKE 'zt\\_nd\\_%' AND u.username <> 'zt_nd_casey' ORDER BY u."createdAt", u.username`,
    [w.couchId]
  );
  const four = ["alex", "riley", "jordan", "sam"].map((x) => rows.find((r) => r.username === `zt_nd_${x}`)).filter(Boolean);
  return [...four, ...rows.filter((r) => !four.includes(r))];
}

async function up(pool, w, o = {}) {
  const all = await people(pool, w);
  const T = w.through;
  const next = T + 1;
  const sid = w.seasonId;
  // Where each of them is.
  if (all.length > 4) {
    const back = o.level ? [0, 0, 0, 2] : [0, 0, 0, 2, 0, 0, 1, 1, 1, 2, 4, 0];
    for (const [i, p] of all.entries()) {
      const at = Math.max(0, T - (back[i] ?? 0));
      await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [p.id, sid, at]);
      await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [p.id, Object.values(w.leagues), at]);
    }
    const quiet = all[11] ?? all[7];
    await pool.query("INSERT INTO user_settings (user_id, share_where) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET share_where = $2", [quiet.id, !!o.level]);
  }
  const seen = new Map((await pool.query("SELECT user_id, seen_through FROM show_follows WHERE season_id = $1", [sid])).rows.map((r) => [r.user_id, r.seen_through]));
  if (o.aired) {
    // The season's days moved back until the next episode aired yesterday.
    const { rows } = await pool.query(`SELECT extract(epoch FROM ((((premiere_date + ($2::int - 1) * 7) + air_time) AT TIME ZONE air_tz) - now())) / 86400 AS days FROM show_seasons WHERE id = $1`, [sid, next]);
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date - $2::int WHERE id = $1", [sid, Math.ceil(Number(rows[0].days))]);
    for (const p of all.slice(1, all.length > 4 ? 3 : 2)) await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [p.id, sid, next]);
  }
  // The couch's chat, a line every couple of hours; the reveals of the last episode; a few reactions.
  await pool.query("DELETE FROM chat_messages WHERE couch_id = $1 AND season_id = $2", [w.couchId, sid]);
  const say = async (p, hoursAgo, type, text) =>
    (await pool.query("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, author_seen, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, now() - make_interval(mins => $8)) RETURNING id", [w.couchId, sid, p.id, p.name, type, text, seen.get(p.id) ?? T, Math.round(hoursAgo * 60)])).rows[0].id;
  const level = all.filter((p) => (seen.get(p.id) ?? 0) >= T);
  for (const [i, p] of level.slice(1).entries()) await say(p, 40 - i * 0.2, "reveal", `revealed episode ${T}`);
  const lines = Math.max(6, all.length);
  for (let i = 0; i < lines; i++) {
    const p = all[(i * 5 + 1) % all.length];
    const id = await say(p, 30 - i * 2.2, "message", SAID[i % SAID.length]);
    if (i % 4 === 1) for (const [k, q] of all.filter((x) => x.id !== p.id).entries()) await pool.query("INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [id, q.id, ["🔥", "😂", "😱"][k % 3]]);
  }
  // Their GIFs for the last episode: everyone who has seen it but one more, and alex with `--mine`.
  for (const [i, p] of level.slice(o.mine ? 0 : 1, Math.max(3, level.length - 1)).entries()) await pool.query("INSERT INTO episode_gifs (user_id, season_id, episode, gif, created_at) VALUES ($1, $2, $3, $4, now() - make_interval(mins => $5)) ON CONFLICT DO NOTHING", [p.id, sid, T, JSON.stringify(tile(TILES[i % TILES.length])), i * 7]);
  // Along the next one.
  await pool.query("DELETE FROM watch_reactions WHERE season_id = $1 AND episode = $2", [sid, next]);
  for (let i = 0; i < ALONG.length; i++) {
    const p = all[(i * 5 + 1) % all.length];
    if (p === all[0] && i % 2) continue;
    await pool.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text, created_at) VALUES ($1, $2, $3, $4, $5, 'text', $6, now() - interval '2 hours')", [sid, next, 40_000 + i * 57_000, p.id, w.couchId, ALONG[i]]);
  }
  await now(pool, w, o);
  if (o.plan) {
    await pool.query("DELETE FROM watch_plans WHERE season_id = $1", [sid]);
    const { rows } = await pool.query(
      `INSERT INTO watch_plans (couch_id, season_id, episode, how, starts_at, created_by)
       SELECT $1, $2, $3, 'live', ((premiere_date + ($3::int - 1) * 7) + air_time) AT TIME ZONE air_tz, $4 FROM show_seasons WHERE id = $2 RETURNING id`,
      [w.couchId, sid, next, all[1].id]
    );
    for (const [i, p] of all.slice(0, -1).entries()) await pool.query("INSERT INTO watch_plan_people (plan_id, user_id, answer, invited, answered_at) VALUES ($1, $2, $3, true, now())", [rows[0].id, p.id, i === 3 ? "out" : "in"]);
  }
  return all;
}

/** Everyone but alex and the last three on the next episode, near `at` minutes in, their clocks running (`--aired`: three of them). */
async function now(pool, w, { at = 14, aired = false } = {}) {
  const all = await people(pool, w);
  const next = w.through + 1;
  await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.seasonId]);
  const on = aired ? all.slice(3, 6) : all.slice(1, all.length > 4 ? -3 : 3);
  for (const [i, p] of on.entries()) {
    const { rows } = await pool.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, $2, $3, $4, 'stream', $5, now()) RETURNING id", [w.seasonId, next, w.couchId, p.id, at * 60_000 + (i - 2) * 95_000]);
    await pool.query("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '2 hours')", [rows[0].id, p.id]);
  }
  return on;
}

module.exports = { up, now, people };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("couch-night runs against a local database only");
  const args = process.argv.slice(2);
  const at = Number((args.find((a) => a.startsWith("--at=")) || "--at=14").slice(5));
  const pool = new Pool({ connectionString: DB });
  const o = { level: args.includes("--level"), plan: args.includes("--plan"), aired: args.includes("--aired"), mine: args.includes("--mine"), at };
  const run = args[0] === "up" ? up : args[0] === "now" ? now : null;
  if (!run) throw new Error("usage: up [--level] [--plan] [--aired] | now [--at=14]");
  run(pool, readWorld(), o)
    .then((who) => console.log(`[couch-night] ${args.join(" ")}: ${who.map((p) => p.name).join(", ")}`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
