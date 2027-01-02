/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: an account deleted for good (src/lib/server/gone.ts, my-account.ts; migration 0544), walked on a made-up couch with a row in every table a person can be in (backup-fixture.js, and what that
// has none of: calls, a round of Take a sip and a watch along that somebody going had begun and others are in, what they said happened, their lines in the desk's history, their email all over it).
//
//   For whoever runs everything on the couch (Zelda), then for somebody who only plays there (Annika), each twice: by themselves, and by a site admin at the desk.
//     every table     what's there before and after, row by row: nothing of anybody else's is gone or changed but what's meant to be, each said here (MEANT); every column that points at a person had a row
//     the games       everybody else's seat, team, picks and points as they were; a game and the couch have somebody running them, who's told
//     what stood      the couch's own word and a call are settled as they were
//     by name         nowhere in the desk's history, the reports or anywhere an email's kept; only where /privacy says it stays (STAYS)
//   A deletion that's cut off partway is finished by the daily job; one from before this has its name taken out of the history.
//   With --copy, on a copy of real couches (one made for this alone: somebody's really deleted from it): whoever's in the most games goes (--nth=1, the next), and every table of every season everybody else on their couch can
//   open is read before and after, as the app reads it. It says how many rows, never whose.
//   With --web, by the pages and routes on $BASE (account-gone-web.js), and pictures at 412 x 760 in <outDir>.
//
//   AUTH_DATABASE_URL=<a local copy, migrated> node scripts/dev-test/check-account-gone.js [--web <outDir>] [--say]   (or --copy, alone)
//
// (--say: every row that changed, for reading.) Its people are zt_; it takes them away as it ends. Refuses a database that isn't on this machine. Prints PASS/FAIL; exit 1 on any.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const fixture = require("./backup-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-account-gone runs against a local database only");
const args = process.argv.slice(2);
const SAY = args.includes("--say");
const out = args.find((a) => !a.startsWith("--"));
const pool = new Pool({ connectionString: DB });
const q = async (sql, p) => (await pool.query(sql, p)).rows;

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 1500)})` : ""}`);
  if (!ok) failures++;
};

// Our own code with no server round it: what Next does after an answer is done at once.
const stand = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "zt-gone-")), "next-server.js");
fs.writeFileSync(stand, "module.exports = { after: (f) => void Promise.resolve().then(typeof f === 'function' ? f : () => f).catch((e) => console.error('after:', e.message)), NextResponse: Response, NextRequest: Request };");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": stand } });
const gone = jiti("../../src/lib/server/gone.ts");
const { withLeagueLock } = jiti("../../src/lib/server/db.ts");
const { deleteAccount } = jiti("../../src/lib/server/desk-person-actions.ts");
const { standsOf, ownOf } = jiti("../../src/lib/server/own-settled.ts");
const { wordOf } = require("../../src/lib/game/couch-word.js");

const ZELDA = { name: "Zelda Quill", username: "zt_tester", email: "zelda.quill@zt-mail.test", was: "zeldaq_old", wasEmail: "zq@zt-old.test" };
const ANNIKA = { name: "Annika", username: "zt_bk_ann", email: "annika@zt-mail.test", was: "annika_old", wasEmail: "an@zt-old.test" };
const [BOSS, MO] = ["zt_gone_boss_id", "zt_gone_mo_id"];

/** The couch, with everything on it. */
async function up() {
  await down();
  const { leagues } = await fixture.up(pool);
  const [classic, roster] = leagues.map((l) => l.leagueId);
  const zelda = (await q(`SELECT id FROM "user" WHERE username = $1`, [ZELDA.username]))[0].id;
  const annika = "zt_bk_ann_id";
  const couch = (await q("SELECT couch_id FROM leagues WHERE id = $1", [classic]))[0].couch_id;
  const season = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-show'"))[0].id;
  // An admin, and somebody else on the couch who plays: whoever's left isn't alone with it.
  for (const [id, name, role] of [[BOSS, "zt_gone_boss", "admin"], [MO, "zt_gone_mo", null]])
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, $4, true, now(), now())`, [id, name, `${name}@zt-mail.test`, role]);
  await q("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')", [couch, MO]);
  const seat = async (league, who, n) =>
    q("INSERT INTO league_memberships (league_id, user_id, player_id, role) SELECT id, $2, state->'players'->$3::int->>'id', 'member' FROM leagues WHERE id = $1 ON CONFLICT DO NOTHING", [league, who, n]);
  await seat(classic, MO, 2);
  await seat(roster, annika, 1);
  for (const [id, who] of [[zelda, ZELDA], [annika, ANNIKA]]) await everywhere(id, who, { couch, season, classic, zelda });

  // The couch's own rules, with moments of its own: whoever runs it settles one, though the others said otherwise since; two of them agree on another. And its word on a question.
  await q(
    `UPDATE rulebooks SET provenance = $2::jsonb, blocks = blocks || '{"customMoments": [{"id": "ztCried", "label": "zt cried", "answeredBy": "league", "counted": "yesNo"}, {"id": "ztFell", "label": "zt fell", "answeredBy": "league", "counted": "yesNo"}]}'::jsonb
      WHERE id = (SELECT rulebook_id FROM leagues WHERE id = $1)`,
    [classic, JSON.stringify({ ours: "true", couchId: couch, seasonId: season })]
  );
  const said = (who, moment, name, days) =>
    q("INSERT INTO couch_answers (couch_id, season_id, episode_number, moment_id, user_id, picks, updated_at) VALUES ($1, $2, 1, $3, $4, $5, now() - make_interval(days => $6))", [couch, season, moment, who, JSON.stringify([{ name }]), days]);
  await said(zelda, "ztCried", "Castaway 0", 3);
  await said(MO, "ztCried", "Castaway 1", 2);
  await said(annika, "ztCried", "Castaway 1", 2);
  await said(MO, "ztFell", "Castaway 1", 2);
  await said(annika, "ztFell", "Castaway 1", 2);
  await q("INSERT INTO couch_words (league_id, question, episode, said_by, answer, said_at) VALUES ($1, 'zt-word', 1, $2, '\"yes\"', now() - interval '3 days'), ($1, 'zt-word', 1, $3, '\"no\"', now() - interval '2 days')", [classic, zelda, MO]);
  // Each game written once as the app writes it, so what a write puts right in one from before isn't taken for the deletion's.
  for (const l of await q("SELECT id FROM leagues WHERE slug LIKE 'zt-%'")) await withLeagueLock(l.id, async () => {});
  return { zelda, annika, couch, season, classic, copy: (await q("SELECT rulebook_id AS id FROM leagues WHERE id = $1", [classic]))[0].id };
}

/** One of the two, wherever else somebody can be. */
async function everywhere(id, who, { couch, season, classic, zelda }) {
  const first = who.name.split(" ")[0];
  const one = async (sql, p) => (await q(sql, p))[0].id;
  await q(`UPDATE "user" SET name = $2, email = $3 WHERE id = $1`, [id, who.name, who.email]);
  await q(`INSERT INTO account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt") VALUES ($1, $2, 'google', $2, now(), now())`, [`zt-acc-${id}`, id]);
  await q(`INSERT INTO session (id, "expiresAt", token, "createdAt", "updatedAt", "userAgent", "userId") VALUES ($1, now() + interval '9 days', $1, now(), now(), 'zt', $2)`, [`zt-ses-${id}`, id]);
  await q(`INSERT INTO verification (id, identifier, value, "expiresAt") VALUES ($1, 'reset-password:zt', $2, now() + interval '1 hour'), ($3, $4, 'zt', now() + interval '1 hour')`, [`zt-ver-${id}`, id, `zt-ver2-${id}`, who.email]);

  const line = (entity, entityId, action, text, before, after, undo) =>
    q("INSERT INTO admin_changes (entity, entity_id, action, text, before, after, undo, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [entity, entityId, action, `zt: ${text}`, ...[before, after, undo].map((x) => (x ? JSON.stringify(x) : null)), BOSS]);
  await line("person", id, "account", `Renamed from ${who.was} to ${who.username}; Email changed from ${who.wasEmail} to ${who.email}`, null, null, { type: "person", do: "account", username: who.was, name: who.was, set: who.username, email: who.wasEmail, setEmail: who.email });
  await line("person", MO, "linked", `Linked to ${first}'s seat in Hosers`, null, { leagueId: classic, batch: "zt" });
  await line("couch", couch, "zt", `${first} left with just her games`, null, { userId: id, name: first }, { type: "zt", userId: id });
  await line("game", classic, "erase-seat", `Erased ${first}'s seat`, { name: first, playerId: "p" });
  await line("report", "00000000-0000-4000-8000-0000000000aa", "delete", `Deleted "it broke", from ${who.username}`, { message: `it broke. ${who.email}`, username: who.username });
  // Somebody on the show can have the same name: a season's lines are about them.
  await line("season", season, "episode", `${first} voted out`, { name: first, games: [classic] });
  await q("INSERT INTO issue_reports (user_id, username, type, message) VALUES ($1, $2, 'issue', $3)", [id, who.username, `zt: it's ${first}, write to ${who.email}`]);
  await q("INSERT INTO league_invites (league_id, invited_by, identifier) VALUES ($1, $2, $3), ($1, $2, $4)", [classic, MO, who.email, who.username]);
  await q("INSERT INTO user_steps (user_id, at, until, step) VALUES ($1, now(), now(), '/home')", [id]);
  await q("INSERT INTO new_accounts (user_id, way) VALUES ($1, 'password') ON CONFLICT DO NOTHING", [id]);
  await q("INSERT INTO user_last_seen (user_id, last_seen_at) VALUES ($1, now()) ON CONFLICT DO NOTHING", [id]);
  await q("INSERT INTO user_hidden_again (user_id) VALUES ($1)", [id]);

  // What each of them began that Mo's in, and the same by themselves.
  const nth = id === zelda ? 0 : 1;
  for (const c of [couch, null]) {
    const call = await one(
      `INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode) VALUES ($1, 3, $2, $3, '{"form": "own", "question": "zt: does he cry?", "answers": "own", "options": ["Yes", "No"]}', '{"n": 1}', 61000, 300000, 'live') RETURNING id`,
      [season, c, id]
    );
    for (const u of c ? [id, MO] : [id]) await q("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, 'Yes', 62000)", [call, u]);
    await q("INSERT INTO show_call_said (call_id, user_id, answer, at_ms) VALUES ($1, $2, 'Yes', 90000)", [call, id]);
    const result = await one(`INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, 3, $2, 'zt', 'event', 'zt', '{"Castaway 0"}') RETURNING id`, [season, c]);
    await q("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 1000, 'live')", [result, id]);
    const sip = await one("INSERT INTO sip_games (season_id, episode, couch_id, made_by, cards) VALUES ($1, $2, $3, $4, '[]') RETURNING id", [season, 3 + nth, c, id]);
    for (const u of c ? [id, MO] : [id]) await q("INSERT INTO sip_taps (user_id, key, game_id, card, at_ms) VALUES ($1, gen_random_uuid(), $2, 'zt', 1)", [u, sip]);
  }
  // A night's polls (0545): what each of them said with the couch, that Mo answered too, and what they said by themselves.
  await q("INSERT INTO night_polls (season_id, episode, polls) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [season, 3 + nth, JSON.stringify([{ key: "best", form: "faces", ask: "zt: who had the best night?", at: 1, when: "end" }, { key: "week", form: "sides", ask: "zt: would you last a week?", sides: ["Yes", "No"], at: 0.6, when: "soon" }])]);
  for (const [u, poll, c, answer] of [[id, "best", couch, "zt-a"], [MO, "best", couch, "zt-b"], [id, "week", null, "1"]])
    await q("INSERT INTO night_poll_answers (user_id, season_id, episode, poll, couch_id, answer, asked_ms, at_ms) VALUES ($1, $2, $3, $4, $5, $6, 1000, 2000)", [u, season, 3 + nth, poll, c, answer]);
  // Their face on a comment in that night's talk, and Mo's on the same one (0571).
  for (const u of [id, MO]) await q("INSERT INTO talk_faces (user_id, couch_id, what, season_id, episode) VALUES ($1, $2, $3, $4, $5)", [u, couch, `reddit:zt${nth}`, season, 3 + nth]);
  // An emoji each at a moment of a lobby's episode (0592): theirs alone, so it goes with them and Mo's stays.
  for (const u of [id, MO]) await q("INSERT INTO lobby_cheers (user_id, season_id, episode, at_ms, emoji) VALUES ($1, $2, $3, 1000, $4)", [u, season, 3 + nth, "\u{1F44F}"]);
  const plan = await one("INSERT INTO watch_plans (couch_id, season_id, episode, how, starts_at, created_by) VALUES ($1, $2, $3, 'live', now(), $4) RETURNING id", [couch, season, 5 + nth, id]);
  const night = await one("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, together, plan_id, mode, changed_by) VALUES ($1, $2, $3, $4, true, $5, 'live', $4) RETURNING id", [season, 5 + nth, couch, id, plan]);
  await q("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2), ($1, $3)", [night, id, MO]);
  const own = await one("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode) VALUES ($1, 7, NULL, $2, 'stream') RETURNING id", [season, id]);
  await q("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2)", [own, id]);
  const [letters, event] = [nth ? "ATTY" : "ATTZ", `zt-l-${nth}`];
  await q("INSERT INTO watch_letters (letters, couch_id, league, event_id, game, made_by) VALUES ($1, $2, 'football/zt', $3, '{}', $4)", [letters, couch, event, id]);
  await q("INSERT INTO watch_guests (couch_id, league, event_id, user_id, letters, sent_by) VALUES ($1, 'football/zt', $2, $3, $5, $4), ($1, 'football/zt', $2, $4, $5, $3)", [couch, event, MO, id, letters]);
  await fill(id, { couch, season, classic, nth });
}

/** Tables nobody on backup-fixture.js's couch is in, for both of them: each says what it is by its name. */
async function fill(id, { couch, season, nth }) {
  const user = async (sql) => q(sql, [id]).catch((e) => console.log(`      (no row: ${sql.slice(0, 60)}: ${e.message})`));
  await user("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, 'https://zt.example/' || $1, 'zt', 'zt')");
  await user("INSERT INTO kept_nights (user_id, letters, started, night, over) VALUES ($1, 'KQRM', now(), '{}', true)");
  await user("INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window) SELECT $1, id, 'zt', 1, 'zt' FROM leagues WHERE slug = 'zt-classic'");
  await user("INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'chat', 'zt', 'zt', '/')");
  await user("INSERT INTO phone_clocks (user_id, phone, off_ms, since, seen_at) VALUES ($1, 'zt', 1, now(), now())");
  await user("INSERT INTO late_moves (user_id, league_id) SELECT $1, id FROM leagues WHERE slug = 'zt-classic'");
  await user("INSERT INTO waiver_runs_seen (user_id, league_id, period_id) SELECT $1, id, 'zt' FROM leagues WHERE slug = 'zt-classic'");
  await user("INSERT INTO user_about (user_id, town, country) VALUES ($1, 'Ztown', 'US')");
  await user("INSERT INTO visit_about (user_id, town, country) VALUES ($1, 'Ztown', 'US')");
  await user("INSERT INTO sent_lines (user_id, key, line) VALUES ($1, gen_random_uuid(), gen_random_uuid())");
  await user("INSERT INTO sports_watching (couch_id, game_id, user_id, league) SELECT id, 'zt-1', $1, 'football/zt' FROM couches WHERE name = 'ZT couch' LIMIT 1");
  const on = "FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-show'";
  await user(`INSERT INTO point_sets (user_id, show_id, name, base, points) SELECT $1, s.id, 'zt set', 'show', '{}' ${on}`);
  await user(`INSERT INTO put_away (user_id, season_id, what) SELECT $1, ss.id, 'zt' ${on}`);
  await user(`INSERT INTO season_outs (season_id, episode, user_id) SELECT ss.id, 1, $1 ${on} ON CONFLICT DO NOTHING`);
  await user(`INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games) SELECT $1, ss.id, 1, 'zt', 1, 1, 1, '' ${on}`);
  await user(`INSERT INTO story_counts (season_id, episode_number, what, cast_id, user_id, n) SELECT ss.id, 1, 'zt', c.id, $1, 1 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN season_cast c ON c.season_id = ss.id WHERE s.slug = 'zt-show' LIMIT 1`);
  await user(`INSERT INTO story_questions (season_id, episode_number, position, question, source, made_by) SELECT ss.id, 1, ${nth + 1}, 'zt: who laughed first?', 'list', $1 ${on}`);
  await user(`INSERT INTO story_says (question_id, user_id, says) SELECT id, $1, 'Castaway 0' FROM story_questions WHERE made_by = $1`);
  await user(`INSERT INTO ai_asks (run, kind, season_id, episode_number, user_id, book, brief_code, expires_at) SELECT 'zt-run-${nth}', 'zt', ss.id, 1, $1, '{}', 'zt', now() + interval '1 day' ${on}`);
  // An award show's: a list they typed in, who they said won (for the couch, and for their own screen as a guest), an award they've been told, and who they said deserved it.
  await q("INSERT INTO season_awards (season_id, key, position, name) VALUES ($1, $2, $3, 'zt: Best Ferry') ON CONFLICT DO NOTHING", [season, `zt-award-${nth}`, nth + 1]);
  await q("INSERT INTO award_reads (season_id, source, by_user) VALUES ($1, $2, $3) ON CONFLICT (season_id, source) DO UPDATE SET by_user = $3", [season, nth ? "hand" : "paste", id]);
  await q("INSERT INTO award_voices (season_id, award_key, source, couch_id, by_user, keys, since, last) VALUES ($1, $2, 'couch', $4, $3, '{zt}', now(), now()), ($1, $2, 'self', NULL, $3, '{zt}', now(), now())", [season, `zt-award-${nth}`, id, couch]);
  await q("INSERT INTO award_told (user_id, season_id, award_key) VALUES ($1, $2, $3), ($4, $2, $3)", [id, season, `zt-award-${nth}`, MO]);
  await q("INSERT INTO award_nominees (season_id, award_key, key, name) VALUES ($1, $2, 'zt', 'zt: The Ferry') ON CONFLICT DO NOTHING", [season, `zt-award-${nth}`]);
  await q("INSERT INTO award_deserved (user_id, season_id, award_key, key) VALUES ($1, $2, $3, 'zt'), ($4, $2, $3, 'zt')", [id, season, `zt-award-${nth}`, MO]);
  await q("INSERT INTO episode_notes (couch_id, season_id, from_user, to_user, episode, text) VALUES ($1, $2, $3, $4, $5, 'zt: a note'), ($1, $2, $4, $3, $5, 'zt: another')", [couch, season, id, MO, 8 + nth]);
}

async function down() {
  await fixture.down(pool);
  await q("DELETE FROM verification WHERE id LIKE 'zt-ver%'");
  await q("DELETE FROM admin_changes WHERE text LIKE 'zt:%' OR user_id LIKE 'zt_gone_%' OR entity_id LIKE 'zt_%' OR text = 'Deleted their own account'");
  await q("DELETE FROM issue_reports WHERE message LIKE 'zt:%'");
  await q(`DELETE FROM "user" WHERE id LIKE 'zt_gone_%' OR id = 'zt_bk_ann_id' OR username = 'zt_tester'`);
  await q("DELETE FROM couches WHERE name = 'ZT couch'").catch(() => {});
  for (const t of ["user_versions", "user_hidden_again"]) await q(`DELETE FROM ${t} x WHERE NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = x.user_id)`);
}

/** Every table, row by row, each by its key. */
let tables;
async function all() {
  tables ??= await q(
    `SELECT t.table_name AS name, (SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        WHERE i.indrelid = format('%I', t.table_name)::regclass AND i.indisprimary) AS key
       FROM information_schema.tables t WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND t.table_name <> 'schema_migrations' ORDER BY 1`
  );
  const snap = new Map();
  for (const t of tables) {
    // (The copy's own games are tens of megabytes of state, and nobody made up is in them.)
    const rows = await q(`SELECT to_jsonb(x) AS r FROM "${t.name}" x${t.name === "leagues" ? " WHERE slug LIKE 'zt-%'" : ""}`);
    snap.set(t.name, new Map(rows.map(({ r }) => [JSON.stringify(t.key ? t.key.map((k) => r[k]) : r), r])));
  }
  return snap;
}
/** The columns that point at a person, whichever way. */
const pointers = () =>
  q(`SELECT c.conrelid::regclass::text AS tab, a.attname::text AS col, c.confdeltype::text AS how FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.confrelid = '"user"'::regclass UNION ALL SELECT * FROM (VALUES ('couch_answers','user_id','x'), ('show_call_said','user_id','x'), ('live_result_taps','user_id','x'), ('couch_words','said_by','x'),
        ('couch_pictures','set_by','x'), ('waiver_claims','updated_by','x'), ('season_moment_suggestions','made_by','x'), ('user_hidden_again','user_id','x'), ('user_versions','user_id','x')) v ORDER BY 1, 2`);

/** Moved on by the database itself whenever anything is, and says nothing of anybody. */
const CLOCKS = new Set(["user_versions", "league_versions", "room_versions", "season_versions", "cards_pending", "game_cards"]);
const nobody = (x) => /^gone:[0-9a-f]{24}$/.test(x ?? "");
/** What else goes, comes or changes, and why (a: before; b: after). */
const MEANT = {
  // Kept, under a name made up for it.
  couch_answers: (a, b) => nobody(b?.user_id),
  couch_words: (a, b) => nobody(b?.said_by),
  show_call_said: (a, b) => nobody(b?.user_id),
  live_result_taps: (a, b) => nobody(b?.user_id),
  couch_pictures: (a, b) => nobody(b?.set_by),
  // Somebody else runs the couch, and its letters are theirs; a game's new Commissioner, who's told.
  couch_members: (a, b) => a?.role === "member" && b?.role === "owner",
  watch_letters: (a, b) => !!a && !!b && b.made_by !== a.made_by,
  league_memberships: (a, b) => !!a && a.role !== "commissioner" && b?.role === "commissioner",
  notifications: (a, b) => !a && b.key?.startsWith("handed:"),
  // What says it happened, and what named them.
  league_changes: (a, b) => (!a && ["role", "member"].includes(b.kind)) || (!!a && !!b && a.text === b.text),
  admin_changes: (a, b) => (!a && ["delete", "game-gone"].includes(b.action)) || (!!a && !!b && a.entity !== "season"),
  issue_reports: (a, b) => !!a && !!b && b.user_id === null,
  league_invites: (a, b) => !!a && !b,
  verification: (a, b) => !!a && !b,
  // With a game nobody else plays: what was said in its own chat, and being its group's favorite. A result scored on her own.
  chat_messages: (a, b) => !!a && !b && a.league_id && !a.couch_id,
  league_groups: (a, b) => !!b && b.favorite_league_id === null,
  live_results: (a, b) => !!a && !b && a.couch_id === null,
  // (Looked at seat by seat, below.)
  leagues: (a, b) => !!a && !!b,
};
/** Rows that hang off one of theirs, and go with it. */
const WITH_IT = { bingo_marks: ["card_id", "bingo_cards"], sip_taps: ["game_id", "sip_games"], show_call_answers: ["call_id", "show_calls"], watch_session_people: ["session_id", "watch_sessions"], chat_reactions: ["message_id", "chat_messages"], live_result_taps: ["result_id", "live_results"] };
/** Where their name stays, as /privacy says: what they wrote to a couch, and their seat in a game others play with what that game's own history says. */
const STAYS = { chat_messages: ["author_name"], leagues: ["state", "name"], league_changes: ["text", "undo"], game_cards: null };
/** Columns the walk has no row at, and why. */
const NOBODYS = new Set(["preview_uses.user_id", "preview_week_shares.user_id", "live_research_marks.user_id"]);

/** A game but for her seat; and out of a line for somebody new, she's out of it and everybody else is in the order they were. */
const others = (state, seat) => {
  const queue = state.midSeason?.queue;
  return JSON.stringify({ ...state, players: state.players.filter((p) => p.id !== seat), ...(queue && { midSeason: { ...state.midSeason, queue: { ...queue, at: null, order: queue.order?.filter((x) => x !== seat) } } }) });
};

async function walk(which, by) {
  const at = await up();
  const p = which === "zelda" ? { id: at.zelda, ...ZELDA } : { id: at.annika, ...ANNIKA };
  const say = `${p.name.split(" ")[0]}, ${by === "desk" ? "by an admin" : "by herself"}`;
  const before = await all();
  const mentions = (r) => JSON.stringify(r).includes(p.id);
  if (which === "zelda" && by === "own") {
    const points = await pointers();
    // (Where the database only empties the name of whoever did something, the row's nobody's to lose: most of those are a site admin's.)
    const set = points.filter((x) => x.how === "n").length;
    const none = points.filter((x) => x.how !== "n" && ![...before.get(x.tab.replace(/"/g, "")).values()].some((r) => [at.zelda, at.annika].includes(r[x.col]))).map((x) => `${x.tab}.${x.col}`);
    check(none.every((x) => NOBODYS.has(x)), `${points.length} columns point at a person: ${set} are only emptied, and of the other ${points.length - set} the couch has a row at ${points.length - set - none.length}`, none.filter((x) => !NOBODYS.has(x)).join(", "));
  }
  const seats = await q("SELECT league_id, player_id FROM league_memberships WHERE user_id = $1", [p.id]);
  const blocks = (await q("SELECT blocks FROM rulebooks WHERE id = $1", [at.copy]))[0].blocks;
  const settled = async () => {
    const s = await standsOf(pool, { copyId: at.copy, couchId: at.couch, seasonId: at.season, moments: ownOf(blocks) }, 1);
    const words = await q("SELECT said_by AS by, answer, extract(epoch FROM said_at)::float8 * 1000 AS at FROM couch_words WHERE league_id = $1 AND question = 'zt-word'", [at.classic]);
    const runners = await q("SELECT user_id FROM league_memberships WHERE league_id = $1 AND role IN ('commissioner','admin') UNION SELECT said_by FROM couch_words WHERE league_id = $1 AND ran", [at.classic]);
    return JSON.stringify([s.at(1, "ztCried").settled, s.at(1, "ztFell").settled, wordOf(words, { runners: runners.map((r) => r.user_id) }).answer]);
  };
  const stood = await settled();
  const next = await gone.whoRunsNext(p.id);
  // (The fixture's first person is a site admin, for the desk's own tables; nobody can delete one.)
  await q(`UPDATE "user" SET role = NULL WHERE id = $1`, [p.id]);
  if (by === "desk") await deleteAccount({ id: BOSS }, p.id);
  else await gone.deleteFor({ id: p.id, name: p.name, username: p.username, email: p.email }, null);
  await new Promise((r) => setTimeout(r, 500));
  const after = await all();

  // Every table.
  const wrong = [];
  const went = [];
  for (const { name } of tables) {
    if (CLOCKS.has(name)) continue;
    const [a, b] = [before.get(name), after.get(name)];
    const fresh = [...b].filter(([k]) => !a.has(k)).map(([, r]) => r);
    for (const [k, r] of a) {
      const s = b.get(k);
      if (s && JSON.stringify(s) === JSON.stringify(r)) continue;
      if (SAY) console.log(`      ${name}: ${s ? "changed" : "gone"} ${JSON.stringify(r).slice(0, 220)}${s ? `\n         -> ${JSON.stringify(s).slice(0, 220)}` : ""}`);
      if (!s) {
        went.push(name);
        const [col, of] = WITH_IT[name] ?? [];
        const parent = col && before.get(of).get(JSON.stringify([r[col]]));
        const with_ = parent && !after.get(of).has(JSON.stringify([r[col]])) && (mentions(parent) || mentions(r));
        if (!mentions(r) && !with_ && !MEANT[name]?.(r, null)) wrong.push(`${name} lost ${JSON.stringify(r).slice(0, 260)}`);
        continue;
      }
      // Only their own id, emptied out of it.
      const cols = Object.keys(r).filter((c) => JSON.stringify(r[c]) !== JSON.stringify(s[c]));
      if (!cols.every((c) => r[c] === p.id && s[c] === null) && !MEANT[name]?.(r, s)) wrong.push(`${name}.${cols}: ${JSON.stringify(cols.map((c) => [r[c], s[c]])).slice(0, 260)}`);
    }
    for (const r of fresh) if (!MEANT[name]?.(null, r)) wrong.push(`${name} has a new row: ${JSON.stringify(r).slice(0, 260)}`);
  }
  check(!wrong.length, `${say}: nothing of anybody else's went or changed, in ${tables.length} tables (${went.length} rows of hers went, from ${new Set(went).size})`, wrong.slice(0, 8));

  // The games.
  const moved = [];
  for (const { league_id: id, player_id: seat } of seats) {
    const [a, b] = [before, after].map((x) => x.get("leagues").get(JSON.stringify([id])));
    if (!b) {
      if ([...before.get("league_memberships").values()].some((m) => m.league_id === id && m.user_id !== p.id)) moved.push(`${a.name} went`);
    } else if (others(a.state, seat) !== others(b.state, seat)) moved.push(`${a.name}: ${Object.keys(b.state).filter((k) => k !== "players" && JSON.stringify(a.state[k]) !== JSON.stringify(b.state[k])).map((k) => `${k} ${JSON.stringify(a.state[k])} -> ${JSON.stringify(b.state[k])}`.slice(0, 700))}`);
  }
  check(!moved.length, `${say}: everybody else's seat, and all else in the ${seats.length} games she was in, are as they were`, moved);
  if (by === "own") {
    const norun = await q("SELECT l.name FROM leagues l WHERE l.slug LIKE 'zt-%' AND l.stage_of IS NULL AND EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id) AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.role = 'commissioner')");
    check(!norun.length, `${say}: no game's left with nobody running it`, norun);
    if (which === "zelda") {
      const told = await q("SELECT user_id FROM notifications WHERE key LIKE 'handed:%'");
      check(next.length > 0 && next.every((h) => told.some((t) => t.user_id === h.to)), `${say}: whoever runs them now is told (${next.map((h) => `${h.name}, ${h.game}`).join("; ")})`, { next, told });
    }
  }
  const owner = await q("SELECT count(*) FILTER (WHERE role = 'owner')::int AS n, count(*)::int AS on FROM couch_members WHERE couch_id = $1", [at.couch]);
  check(owner[0].n === 1 && owner[0].on === 2, `${say}: the couch has one person who runs it, and the other two are on it still`, owner);
  check((await settled()) === stood, `${say}: what the couch had settled stands: ${stood}`, await settled());
  const kept = (
    await q(
      `SELECT (SELECT count(*)::int FROM show_calls WHERE couch_id = $1 AND episode = 3) AS calls, (SELECT count(*)::int FROM show_call_said s JOIN show_calls c ON c.id = s.call_id WHERE c.couch_id = $1 AND c.episode = 3) AS said,
              (SELECT count(*)::int FROM show_call_answers WHERE user_id = $2) AS mos, (SELECT count(*)::int FROM sip_taps WHERE user_id = $2) AS sips, (SELECT count(*)::int FROM watch_session_people WHERE user_id = $2) AS nights,
              (SELECT count(*)::int FROM watch_letters WHERE couch_id = $1) AS letters`,
      [at.couch, MO]
    )
  )[0];
  check(Object.values(kept).every((n) => n === 2), `${say}: Mo's answers, sips and nights are all there, and what was said on both calls`, kept);
  const polls = { asked: ["night_polls", () => true], mos: ["night_poll_answers", (r) => r.user_id === MO], hers: ["night_poll_answers", (r) => r.user_id === p.id] };
  const [was, is] = [before, after].map((x) => Object.fromEntries(Object.entries(polls).map(([k, [t, of]]) => [k, [...x.get(t).values()].filter(of).map((r) => JSON.stringify(r)).sort()])));
  check(was.hers.length >= 2 && !is.hers.length && was.mos.length === 2 && was.mos.join() === is.mos.join() && was.asked.join() === is.asked.join(), `${say}: what she said to a night's polls went (${was.hers.length}); the polls, and what Mo said to them, are as they were`, { was, is });

  // By name.
  const ways = [p.name, p.name.split(" ")[0], p.username, p.email, p.was, p.wasEmail].map((w) => [w, new RegExp(`(?<![A-Za-z0-9_])${w.replace(/[.]/g, "\\.")}(?![A-Za-z0-9_])`)]);
  const named = [];
  for (const [name, rows] of after)
    for (const r of rows.values()) {
      if (name === "admin_changes" && r.entity === "season") continue;
      const line = name === "admin_changes" && r.entity === "person" && r.entity_id === p.id;
      // (Her seat keeps which account it was, and a game's own history who did what: an id that's nobody's now.)
      if (mentions(r) && !line && !["league_changes", "leagues"].includes(name)) named.push(`${name}: her id in ${JSON.stringify(r).slice(0, 220)}`);
      for (const c of Object.keys(r)) {
        const text = JSON.stringify(r[c]) ?? "";
        for (const [w, is] of ways) if (is.test(text) && (w.includes("@") || (STAYS[name] !== null && !STAYS[name]?.includes(c)))) named.push(`${name}.${c}: "${w}" in ${text.slice(0, 180)}`);
      }
    }
  check(!named.length, `${say}: her name, id and email are nowhere but where they're said to stay`, named.slice(0, 8));
  const lines = (await q("SELECT text FROM admin_changes WHERE text LIKE 'zt:%' AND entity <> 'season' ORDER BY created_at, text")).map((l) => l.text);
  const phrase = by === "desk" ? "somebody whose account was deleted" : "somebody who's deleted their account";
  check(lines.filter((l) => l.includes(phrase)).length >= 5, `${say}: the desk's history says "${phrase}"`, lines);
  const report = (await q("SELECT username, message FROM issue_reports WHERE message LIKE 'zt: it''s%' AND user_id IS NULL"))[0];
  check(report?.username === phrase, `${say}: so does the report she sent`, report);
  check((await q("SELECT 1 FROM admin_changes WHERE entity = 'season' AND text = $1", [`zt: ${p.name.split(" ")[0]} voted out`])).length === 1, `${say}: somebody on the show with the same name is still called it`);
  if (SAY) for (const l of [...lines, report?.message]) console.log("      ", l);
}

async function cutOff() {
  const at = await up();
  await q(`UPDATE "user" SET banned = true, "banReason" = 'Deleting their own account' WHERE id = $1`, [at.annika]);
  await q("INSERT INTO admin_changes (entity, entity_id, action, text, before) VALUES ('person', 'zt_long_gone', 'delete', 'Deleted the account (Oldname)', '{\"name\": \"Oldname\"}'), ('couch', $1, 'game-gone', 'Pool went with Oldname''s account: nobody else played it', NULL)", [at.couch]);
  const { finished } = await gone.finishGone();
  check(finished === 1 && !(await q(`SELECT 1 FROM "user" WHERE id = $1`, [at.annika])).length, "one that was cut off is finished by the daily job");
  check(!(await q("SELECT 1 FROM admin_changes WHERE text LIKE '%Oldname%' OR before::text LIKE '%Oldname%'")).length, "one from before this has its name out of the history");
}

async function onCopy() {
  const { seasonGames } = jiti("../../src/lib/server/season-games.ts");
  const { couchHub } = jiti("../../src/lib/server/couch-hub.ts");
  const [p] = await q(`SELECT u.id, u.name, u.username, u.email, count(*)::int AS n FROM "user" u JOIN league_memberships m ON m.user_id = u.id JOIN leagues l ON l.id = m.league_id WHERE l.deleted_at IS NULL AND l.couch_id IS NOT NULL GROUP BY u.id ORDER BY n DESC OFFSET $1 LIMIT 1`, [Number((args.find((a) => a.startsWith("--nth=")) || "--nth=0").slice(6))]);
  const left = await q(`SELECT DISTINCT u.id, u.name, u.username, u.role, c.couch_id AS couch FROM couch_members c JOIN "user" u ON u.id = c.user_id WHERE u.id <> $1 AND c.couch_id IN (SELECT couch_id FROM couch_members WHERE user_id = $1)`, [p.id]);
  const read = async () => {
    const rows = new Map();
    for (const v of left) {
      const seasons = await q("SELECT DISTINCT ss.id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.couch_id = $1 AND l.deleted_at IS NULL", [v.couch]);
      for (const s of seasons)
        for (const g of (await seasonGames(v, s.id, v.couch)).games)
          for (const r of g.table.filter((x) => x.userId !== p.id && x.userId)) rows.set(`${v.id}|${g.leagueId}|${r.playerId}`, r);
      const hub = await couchHub(v, v.couch, { quiet: true });
      // Home's: the couch's own table (its places close up as somebody leaves the couch; the points don't move), and who's won what.
      const points = (x) => (Array.isArray(x) ? x.flatMap(points) : x && typeof x === "object" ? (x.userId && x.points !== undefined ? [[x.userId, x.points]] : Object.values(x).flatMap(points)) : []);
      points(hub.rankings).forEach(([id, n], i) => id !== p.id && rows.set(`${v.id}|hub|${id}|${points(hub.rankings).slice(0, i).filter((y) => y[0] === id).length}`, { points: n }));
      // Who's won: everybody by their place in a list that puts whoever's left last, so each place is read by whose it is.
      const who = hub.won.people.map((x) => (x.id === p.id || x.gone === "left" ? "gone" : x.id));
      const by = (list) => Object.fromEntries(list.map((n, i) => [who[i], n]).filter(([k, n]) => k !== "gone" && n !== null).sort());
      for (const g of [...hub.won.games, ...hub.won.on]) rows.set(`${v.id}|won ${g.id}|`, { ...g, at: by(g.at) });
      for (const r of hub.won.runs) rows.set(`${v.id}|won ${r.id}|`, { played: by(r.played), games: r.games.map((g) => ({ ...g, who: g.who.map((n) => who[n]).sort() })) });
    }
    return rows;
  };
  const a = await read();
  await q(`UPDATE "user" SET role = NULL WHERE id = $1`, [p.id]);
  const t = Date.now();
  await gone.deleteFor(p, null);
  const took = Date.now() - t;
  const b = await read();
  const off = [];
  for (const [k, r] of a) {
    const s = b.get(k);
    if (!s) off.push(`${k.split("|")[1] === "hub" ? "hub" : "a game"}: a row gone`);
    else for (const f of Object.keys(r)) if (JSON.stringify(r[f]) !== JSON.stringify(s[f])) off.push(`${f}: ${JSON.stringify(r[f])?.slice(0, 80)} -> ${JSON.stringify(s[f])?.slice(0, 80)}`);
  }
  check(a.size > 0 && !off.length, `on a real copy: somebody in ${p.n} games deleted in ${(took / 1000).toFixed(1)} s, and the ${a.size} rows of everybody else's in every table ${left.length} others can open are as they were`, off.slice(0, 12));
  const alone = await q("SELECT count(*)::int AS n FROM leagues l WHERE l.deleted_at IS NULL AND l.couch_id IS NOT NULL AND l.stage_of IS NULL AND EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id) AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.role = 'commissioner')");
  check(alone[0].n === 0, "and no game on it is left with nobody running it", alone);
}

(async () => {
  try {
    if (args.includes("--copy")) {
      await onCopy();
      await pool.end();
      process.exit(failures ? 1 : 0);
    }
    if (!args.includes("--only-web")) {
      for (const [who, by] of [["zelda", "own"], ["annika", "own"], ["zelda", "desk"], ["annika", "desk"]]) await walk(who, by);
      await cutOff();
    }
    if (args.includes("--web") || args.includes("--only-web")) await require("./account-gone-web")({ q, check, up, out, ZELDA, ANNIKA, BOSS, MO });
  } finally {
    await down();
    await pool.end();
  }
  console.log(failures ? `\n${failures} wrong` : "\nall as it should be");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
