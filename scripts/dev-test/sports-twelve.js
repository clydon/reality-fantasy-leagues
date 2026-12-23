// Dev-only: twelve people in the couch's games on a football week (lane 6 part 65; the user, 2026-12-22: the app is tested alone, with
// computer players, a few, twelve, then a crowd), as the redesign lane's more-people.js does for the show witnesses. On
// redesign-map-world.js's week: the seats of each game of picks and of Squares become `--people` (12). A new seat picks as one of those
// there did, a different one each question, so the sides and the places spread; the squares taken are dealt round everyone. The
// world's drafts keep their four (a slate's teams can't make twelve: a one-game draft with twelve is sports-cats-world.js up
// --games=night --people=12).
//
//   node scripts/dev-test/redesign-map-world.js up --squares --few --props --bank --shown=alex --off=alex     (first, in the background)
//   node scripts/dev-test/sports-twelve.js [--people=12] [--world=.ui-atlas/redesign-map/world.json]
//
// The new people sign in as zt_nd_<name>, zt-pass-12345, and go with the world's `down`; zt_nd rows on a local database only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Pool } = require("pg");
const nf = require("./new-fixture");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const NAMES = ["Christopher", "Priya", "Jo", "Maximilian", "Dana", "Theo", "Nina", "Omar", "Beatriz", "Lee", "Harriet", "Kwame"];
const uid = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  const people = Number(arg("people", "12"));
  const pool = new Pool({ connectionString: url.toString() });
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(w.password);
  const users = {};
  const user = async (name) => {
    if (users[name]) return users[name];
    const was = await pool.query(`SELECT id FROM "user" WHERE username = $1`, [nf.username(name.toLowerCase())]);
    if (was.rows[0]) return (users[name] = was.rows[0].id);
    const id = uid();
    const username = nf.username(name.toLowerCase());
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [id, name, `${username}@example.invalid`, username]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [uid(), id, hash]);
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [w.couch, id]);
    return (users[name] = id);
  };
  // Its games, and the matchups' questions (More picks), each a game of its own; one already seated is left as it is.
  for (const [key, g] of [...Object.entries(w.games), ...Object.entries(w.asks ?? {})]) {
    if (/^(night|season)/.test(key)) continue;
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const state = rows[0].state;
    const had = state.players.filter((p) => !p.automated);
    if (had.length >= people) continue;
    const names = NAMES.slice(0, Math.max(0, people - had.length));
    const added = names.map((name, k) => ({ ...structuredClone(had[k % had.length]), id: crypto.randomUUID(), name }));
    state.players.push(...added);
    const picks = state.squares?.picks;
    if (picks && Object.keys(picks).length) {
      // Everyone's squares, dealt round the table again: as many each as fits.
      const cells = Object.values(picks).flatMap((p) => p.cells).sort((a, b) => ((a * 37) % 101) - ((b * 37) % 101));
      const from = Object.values(picks)[0].from;
      state.squares.picks = Object.fromEntries(state.players.map((p, i) => [p.id, { cells: cells.filter((_, k) => k % state.players.length === i).sort((a, b) => a - b), from }]));
    }
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [g.leagueId, JSON.stringify(state)]);
    const { rows: seats } = await pool.query("SELECT player_id, results_seen_through FROM league_memberships WHERE league_id = $1", [g.leagueId]);
    const { rows: answers } = await pool.query("SELECT player_id, question, episode, answer, late, changes FROM game_answers WHERE league_id = $1 ORDER BY question, player_id", [g.leagueId]);
    const by = new Map();
    for (const a of answers) by.set(`${a.question}|${a.episode}`, [...(by.get(`${a.question}|${a.episode}`) ?? []), a]);
    for (const [k, p] of added.entries()) {
      const id = await user(p.name);
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [g.leagueId, id, p.id, seats[0]?.results_seen_through ?? null]);
      let i = 0;
      for (const list of by.values()) {
        const a = list[(k + i++ * (1 + (k % 3))) % list.length];
        await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8) ON CONFLICT DO NOTHING", [g.leagueId, p.id, a.question, a.episode, JSON.stringify(a.answer), id, a.late, a.changes]);
      }
    }
    console.log(`${key}: ${had.length} playing, now ${state.players.length}`);
  }
  await pool.end();
})().catch((e) => (console.error(e), process.exit(1)));
