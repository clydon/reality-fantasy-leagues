// Dev-only check: a season's file imported whole into the show library (src/lib/server/library/import.ts, docs/PLAN-show-library.md), on a database
// of its own that's made for it and dropped after. The season is made up: ZT Big House 3, ten people, four episodes out and a fifth to come,
// played by the Big Brother rulebook in this repo.
//   1. Two readers' short answers are opened out and held together: where they differ is asked of a third, and what the third couldn't tell is out
//      of both and said as not known.
//   2. A try writes nothing. An import adds the show, its season, how it's played, what scores, who's in it, the results and the write-ups; the same
//      file again changes nothing at all, in any table.
//   3. A file is refused whole, with nothing written: a result its readers split on, one only one of them found, an answer that isn't one.
//   4. Somebody who's been here today follows it: nothing is left for our bot to ask (its plan, the write-ups, the look-ups, the names they go
//      by, getting it ready, the tie-break). Once the fifth episode airs, that one is due and no other.
//   5. A person's own correction stands: a photo somebody took away isn't put back, a result decided on the desk isn't touched.
//   6. A game on it: a different file writes nothing, and says where they differ without saying what.
//   7. Taken back in one step: not while it's followed or played; then every table is as it was.
//   8. A season that hasn't started, with nobody announced: the show's a game, with nobody in it; the cast goes in when a later file has it.
//      And the three depths a season can be at: listed, ready to play, whole.
//   9. Who may call it: not from outside the server, not without the key, not with a wrong one.
//
//   node scripts/dev-test/check-library.js [--keep]
//
// Needs AUTH_DATABASE_URL on this machine, only for its server: it makes and drops the database zt_library there. Never the real bot, and nothing
// outside this machine. Prints PASS/FAIL; exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-library runs on a local server only");
const at = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_library";
process.env.AUTH_DATABASE_URL = at(NAME);
process.env.LIBRARY_KEY = crypto.randomBytes(32).toString("hex");
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

let failures = 0;
function check(ok, what, detail = "") {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 700)})` : ""}`);
  if (!ok) failures++;
}

const { DAY, day, CAST, airs, fileOf } = require("./library-fixture");

async function main() {
  const admin = new Pool({ connectionString: at("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: at(NAME) });
  // Sign-in's own tables first, as restore-leagues.js makes them.
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  const { migrate } = require("../../db/migrate.js");
  await migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  const { rows: names } = await own.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1");
  /** Every table, as one line each: what changed since is which lines did. */
  const all = async () => {
    const out = {};
    for (const { t } of names) out[t] = (await q(`SELECT count(*)::int AS n, md5(COALESCE(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`))[0];
    return out;
  };
  const moved = (a, b) => Object.keys(a).filter((t) => a[t].h !== b[t].h);

  const I = lib("lib/server/library/import.ts");
  const M = lib("lib/server/library/make.ts");
  const F = lib("lib/game/season-file.ts");
  const { pool } = lib("lib/server/pool.ts");
  const base = await all();

  // ---- 1. the readers ----
  const file = fileOf();
  check(!F.fileProblems(file).length, "the made-up file is a whole one", F.fileProblems(file));
  const asked = await M.questions(file, ["episodes", "scores", "cast", "recaps"]);
  check(asked.ask.length === 3 && /Whatever you leave out is a NO/.test(asked.ask.find((x) => x.name === "episodes")?.text ?? ""), "the season's questions are the app's own, written for a whole season", asked.ask.map((x) => x.name));
  const R = require("../../db/episode-research.js");
  const way = "Evicted by House Vote";
  const gone = (n) => ({ leftTheGame: "yes", exitMethod: way, sources: ["https://example.com/r"], confidence: "high", ...n });
  const compact = (n, more = {}) => ({ episode: n, title: `Night ${n}`, airDate: null, top: { summary: `Night ${n}.` }, people: { [CAST[n - 1]]: gone() }, sources: ["https://example.com/r"], ...more });
  const answers = new Map([1, 2, 3, 4].map((n) => [n, { a: compact(n), b: compact(n) }]));
  let r = await M.readAnswers(file, answers);
  check(!r.open.length && r.file.episodes.every((e) => e.readers.length === 2) && r.results.every((x) => x.agreed >= 1), "two readers who agree need no third", { open: r.open, problems: r.problems, results: r.results });
  const whole = r.file;
  // A moment only one of them says, and one who left another way.
  const field = "headOfHouseholdCompetitionWon";
  const odd = new Map(answers);
  odd.set(2, { a: compact(2, { people: { [CAST[1]]: gone(), [CAST[5]]: { [field]: "yes", sources: ["https://example.com/r"] } } }), b: compact(2) });
  r = await M.readAnswers(file, odd);
  check(r.open.length === 1 && r.open[0].n === 2 && r.open[0].who === CAST[5] && r.open[0].field === field, "what only one reader says is asked of a third, and nothing else is", r.open);
  odd.set(2, { ...odd.get(2), c: { episode: 2, people: { [CAST[5]]: { [field]: "yes" } } } });
  r = await M.readAnswers(file, odd);
  check(!r.open.length && !r.dropped.length && r.file.episodes[1].readers.length === 3, "the third agrees: it goes in with three readers", { open: r.open, dropped: r.dropped, problems: r.problems });
  const three = r.file;
  odd.set(2, { ...odd.get(2), c: { episode: 2, people: { [CAST[5]]: { [field]: "unknown" } } } });
  r = await M.readAnswers(file, odd);
  check(r.dropped.length === 1 && r.file.episodes[1].readers[0].answer.castaways.find((c) => c.name === CAST[5])[field] === "unknown", "the third couldn't tell: out of both, and said as not known", { dropped: r.dropped });
  check(!moved(base, await all()).length, "making a file leaves nothing in the database", moved(base, await all()));

  // ---- 2. a try, an import, the same again ----
  let out = await I.importSeason(whole, { go: false });
  check(!out.kept && !out.problems.length && out.adds.length >= 6, "a try says what it would add", out);
  check(!moved(base, await all()).length, "and writes nothing", moved(base, await all()));
  out = await I.importSeason(whole, { go: true });
  check(out.kept && !out.problems.length && !out.differs.length, "an import goes in", out);
  const id = out.importId;
  const sid = out.seasonId;
  const [s] = await q("SELECT s.*, ss.status, ss.premiere_date::text AS premiere, ss.cast_size, ss.rulebook_live, r.provenance->>'ladderAt' AS ladder, r.review_status AS review FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [sid]);
  check(s.set_up_at && s.created_by === null && s.kind === "competition" && s.status === "airing" && s.cast_size === 10 && s.rulebook_live && s.ladder && s.review === "reviewed" && s.backdrop_url, "it's a game, with its art, its cast and its points, checked by the desk", s);
  const facts = await q("SELECT episode_number AS n, kind, castaway_name AS who, status, fact_status AS f FROM season_decisions WHERE season_id = $1 ORDER BY 1, 2, 3", [sid]);
  check(facts.length >= 4 && facts.every((f) => f.status === "accepted" && f.f === "confirmed"), "every result stands on two sources", facts.filter((f) => f.f !== "confirmed"));
  const src = await q("SELECT source, count(*)::int AS n FROM episode_research GROUP BY 1 ORDER BY 1");
  check(src.map((x) => `${x.source} ${x.n}`).join() === "combined 4,library-a 4,library-b 4", "each reader is a source of their own", src);
  check((await q("SELECT count(*)::int AS n FROM season_episodes WHERE season_id = $1 AND summary IS NOT NULL AND headline IS NOT NULL", [sid]))[0].n === 4, "four write-ups with their headlines");
  const one = await all();
  out = await I.importSeason(whole, { go: true });
  check(!out.kept && !out.adds.length && !out.differs.length && !out.problems.length, "the same file again has nothing to add", out);
  check(!moved(one, await all()).length, "and changes nothing, in any table", moved(one, await all()));

  // ---- 3. refused whole ----
  const bad = async (f, what, re) => {
    const x = await I.importSeason(f, { go: true });
    check(!x.kept && re.test(x.problems.join(" ")) && !moved(one, await all()).length, what, x.problems);
  };
  const other = (change) => {
    const f = structuredClone(whole);
    f.show.tv = { ...f.show.tv, id: 9900002, name: "ZT Other House" };
    f.season.tv.id = 9900004;
    change(f);
    return f;
  };
  const row = (f, n, by, who) => f.episodes[n - 1].readers.find((x) => x.by === by).answer.castaways.find((c) => c.name === who);
  await bad(other((f) => Object.assign(row(f, 3, "b", CAST[2]), { leftTheGame: "no", exitMethod: null })), "a result the readers split on: the whole file's refused", /Episode 3.*split/);
  await bad(other((f) => ((row(f, 3, "a", CAST[6])[field] = "yes"), (row(f, 3, "b", CAST[6])[field] = "unknown"))), "one only one reader found: refused", /Episode 3.*one reader/);
  await bad(other((f) => (f.episodes[1].readers[0].answer.castaways = [])), "an answer about nobody: refused", /Episode 2, reader a/);
  await bad(other((f) => (f.rules = null)), "results for a show that isn't a game, with no word on how it's played: refused", /isn't a game here yet/);
  await bad({ hello: 1 }, "something else altogether: refused", /version|isn't a season/);

  // ---- 4. nothing for our bot ----
  const uid = "zt_lib_ann";
  await own.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, 'Ann', 'zt_lib_ann@example.com', true, $1, $1, true, now() - interval '60 days', now())`, [uid]);
  await own.query("INSERT INTO user_days (user_id, day) VALUES ($1, (now() AT TIME ZONE 'America/New_York')::date)", [uid]);
  await own.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 1)", [uid, sid]);
  const W = lib("lib/server/watched-results.ts");
  const B = require("../../db/bot-research.js");
  const soon = Date.now() + 1.5 * DAY; // before the fifth airs
  const early = (d) => !d || new Date(d).getTime() > soon;
  const plan = await W.lookUpsPlan();
  check(!plan.due.length && early(plan.next), "followed by somebody here today: no episode to look up", plan);
  const runs = await B.planRuns(pool, {});
  check(!runs.due.length && early(runs.next), "no research run due", { due: runs.due.length, next: runs.next });
  check(!(await B.tiebreakQuestions(pool)).length, "nothing for the tie-break");
  check(early(await lib("lib/server/episode-recaps.ts").recapsNextAt()), "no write-up to ask for");
  check((await lib("lib/server/goes-by.ts").goesByNextAt()) === null, "nobody's name to ask about");
  const Fill = lib("lib/server/season-fill.ts");
  const fill = await Fill.startFill({ id: uid }, sid, { episodes: true }, { base: "http://127.0.0.1:9" });
  check(fill.status === "none" && (await Fill.fillsNextAt()) === null, "added to somebody's shows, there's nothing to get ready", fill.status);
  // The fifth airs.
  await own.query("UPDATE season_episodes SET air_at = now() - interval '14 hours' WHERE season_id = $1 AND number = 5", [sid]);
  const then = await W.lookUpsPlan();
  check(then.due.length === 1 && then.due[0].episode === 5, "once the fifth has aired, that one is looked up and no other", then.due);
  await own.query("UPDATE season_episodes SET air_at = $2 WHERE season_id = $1 AND number = 5", [sid, `${day(airs[4])}T01:00:00Z`]);

  // ---- 5. a person's corrections ----
  const [jo] = await q("SELECT id FROM season_cast WHERE season_id = $1 AND name = $2", [sid, CAST[9]]);
  await own.query("UPDATE season_cast SET photo_url = NULL WHERE season_id = $1 AND name = ANY($2)", [sid, [CAST[0]]]);
  await own.query("INSERT INTO season_cast_changes (season_id, season_cast_id, field, before, after, changed_by) SELECT season_id, id, 'photo', 'x', NULL, $2 FROM season_cast WHERE season_id = $1 AND name = $3", [sid, uid, CAST[0]]);
  const more = structuredClone(whole);
  more.cast.answer.castaways[9].photoUrl = "https://example.com/jo.jpg";
  out = await I.importSeason(more, { go: true });
  const [ada] = await q("SELECT photo_url FROM season_cast WHERE season_id = $1 AND name = $2", [sid, CAST[0]]);
  check(out.kept && (await q("SELECT photo_url FROM season_cast WHERE id = $1", [jo.id]))[0].photo_url === "https://example.com/jo.jpg" && ada.photo_url === null, "a missing photo is filled; one somebody took away isn't put back", { out, ada });
  const second = out.importId;
  await own.query("UPDATE season_decisions SET status = 'rejected', fact_status = 'removed', locked_at = now(), locked_by = $2 WHERE season_id = $1 AND episode_number = 3 AND kind = 'elimination'", [sid, uid]);
  const before5 = await all();
  out = await I.importSeason(more, { go: true });
  check(out.differs.length === 1 && out.differs[0].episode === 3 && !out.adds.length, "a result somebody decided is left, and said to differ", out);
  check(moved(before5, await all()).join() === "library_imports", "nothing but that line is written", moved(before5, await all()));
  check(!JSON.stringify(out.differs).includes(CAST[2].split(" ")[0]), "the line says where and how many, never who");
  out = await I.importSeason(more, { go: true });
  check(!out.kept, "the same difference isn't said twice", out);

  // ---- 6. played ----
  const [game] = await q("INSERT INTO leagues (slug, name, join_code, state) VALUES ('zt-lib-game', 'ZT game', 'ZTLIB1', jsonb_build_object('settings', jsonb_build_object('showId', $1::text, 'wikiSeason', '3'))) RETURNING id", [s.slug]);
  const settings = await q("SELECT settings FROM leagues WHERE id = $1", [game.id]);
  const changed = structuredClone(more);
  changed.cast.answer.castaways[8].photoUrl = "https://example.com/new.jpg";
  changed.cast.answer.castaways[0] = { ...changed.cast.answer.castaways[0], name: "Zed New" };
  changed.cast.credits = [];
  await own.query("UPDATE season_cast SET photo_url = NULL WHERE season_id = $1 AND name = $2", [sid, CAST[8]]);
  const before6 = await all();
  out = await I.importSeason(changed, { go: true });
  check(settings[0].settings?.showId === s.slug && !out.adds.length && moved(before6, await all()).join() === "library_imports", "a game on it: nothing's written but where they differ", { out, moved: moved(before6, await all()) });
  check(out.differs.some((d) => d.what === "cast" && d.file === 1 && d.site === 1), "who's in it differs, by count", out.differs);

  // ---- 7. taken back ----
  const no = async (importId, re, what) => {
    const e = await I.takeBack(importId).then(() => null, (x) => x);
    check(e && re.test(e.message), what, e?.message ?? "it went");
  };
  await no(id, /follows it|game on it/, "not taken back while it's used");
  await own.query("DELETE FROM leagues WHERE id = $1", [game.id]);
  await own.query("DELETE FROM show_follows WHERE season_id = $1", [sid]);
  await no(id, /later import/, "nor before the import that added to it");
  await I.takeBack(second);
  check((await q("SELECT photo_url FROM season_cast WHERE id = $1", [jo.id]))[0].photo_url === null, "the second taken back: its photo's gone, and nothing else");
  await I.takeBack(id);
  await own.query("DELETE FROM user_days WHERE user_id = $1", [uid]);
  await own.query(`DELETE FROM "user" WHERE id = $1`, [uid]);
  const back = moved(base, await all());
  // (Its lines in the desk's History and the import's own row stay; the built-in template a rulebook hangs from is made once for good; what counts
  // a change to a person, a season or a game has counted these.)
  check(back.every((t) => ["admin_changes", "library_imports", "rulebooks", "user_hidden_again"].includes(t) || t.endsWith("_versions")) && !(await q("SELECT 1 FROM rulebooks WHERE owner_kind <> 'library'")).length, "taken back, every table is as it was", back);
  await no(id, /already/, "and only once");

  // ---- 8. not started, nobody announced ----
  const early8 = fileOf({ cast: null, episodes: [], unknown: ["Who's in it hasn't been announced"] });
  early8.season.tv = { id: 9900005, number: 4, episodeOrder: null, premiereDate: day(20), endDate: null };
  early8.season.episodes = [{ id: 9900200, season: 4, number: 1, type: "regular", name: "Night 1", airdate: day(20), airstamp: `${day(20)}T01:00:00Z`, runtime: 60 }];
  out = await I.importSeason(early8, { go: true });
  const [u] = await q("SELECT s.set_up_at IS NOT NULL AS game, ss.status, ss.cast_approved_at, ss.cast_size, (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS cast FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [out.seasonId]);
  check(out.kept && u.game && u.status === "upcoming" && u.cast === 0 && u.cast_approved_at === null && u.cast_size === null, "a season that hasn't started goes in without its people", { out, u });
  // Somebody follows it with nobody announced: our bot's asked who's in it only once shows say, and again every few days, never on their account.
  await own.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, 'Ann', 'zt_lib_ann@example.com', true, $1, $1, true, now(), now())`, [uid]);
  await own.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [uid, out.seasonId]);
  await own.query("UPDATE show_seasons SET premiere_date = current_date + 60 WHERE id = $1", [out.seasonId]);
  check((await Fill.fillsNextAt()) === null && (await Fill.startFill({ id: uid }, out.seasonId, {}, { base: "http://127.0.0.1:9" })).status === "none", "two months before it starts, nobody's asked who's in it");
  await own.query("UPDATE show_seasons SET premiere_date = current_date + 20 WHERE id = $1", [out.seasonId]);
  check((await Fill.fillsNextAt()) !== null, "three weeks before, our bot is");
  await own.query("INSERT INTO season_fills (season_id, started_by, step, message, done_at, told_at) VALUES ($1, $2, 'cast', 'Who''s in it hasn''t been announced yet.', now(), now())", [out.seasonId, uid]);
  const again = await Fill.fillsNextAt();
  check(again && again.getTime() > Date.now() + 2.9 * DAY && again.getTime() < Date.now() + 3.1 * DAY, "not announced: asked again in three days", again);
  await own.query("DELETE FROM season_fills");
  // A couch that couldn't wait: a game started with nobody in it, which gets its people when the season does.
  const [porch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [uid]);
  await own.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [porch.id, uid]);
  const ahead = await lib("lib/server/start-game.ts").startGame({ id: uid, name: "Ann" }, out.seasonId, porch.id, { game: "outlast", tell: false });
  const inIt = async () => (await q("SELECT jsonb_array_length(state->'castaways') AS n FROM leagues WHERE id = $1", [ahead.leagueId]))[0].n;
  check((await inIt()) === 0 && (await Fill.fillsNextAt()) !== null, "a game started before anybody's announced: our bot is still asked who's in it", { n: await inIt() });
  const announced = { ...early8, cast: fileOf().cast, unknown: [] };
  await I.importSeason(announced, { go: false });
  while (globalThis.__afterPending?.length) await globalThis.__afterPending.shift();
  check(!(await q("SELECT 1 FROM notifications")).length, "a try of it tells nobody");
  out = await I.importSeason(announced, { go: true });
  check(out.kept && out.adds.join() === "10 people in it" && (await q("SELECT cast_size FROM show_seasons WHERE id = $1", [out.seasonId]))[0].cast_size === 10, "announced, a later file puts them in", out);
  check((await inIt()) === 10, "and into the game that was waiting for them", { n: await inIt() });
  while (globalThis.__afterPending?.length) await globalThis.__afterPending.shift();
  const told = await q("SELECT title, body, link, user_id FROM notifications WHERE key = $1", [`castin:${out.seasonId}`]);
  check(told.length === 1 && told[0].user_id === uid && / are announced$/.test(told[0].title) && / can draft now$/.test(told[0].body), "whoever's in it is told once that they can draft", told);
  const twice = await I.importSeason(announced, { go: true });
  check(!twice.kept && (await inIt()) === 10, "the same file again changes nothing there", twice);
  await own.query("DELETE FROM leagues WHERE id = $1", [ahead.leagueId]);
  await own.query("DELETE FROM couches WHERE id = $1", [porch.id]);
  await own.query("DELETE FROM show_follows WHERE user_id = $1", [uid]);
  await own.query(`DELETE FROM "user" WHERE id = $1`, [uid]);

  // The three depths: listed with its people, then ready to play, then whole, each a file that fills up the one before.
  const deep = (o) => {
    const f = structuredClone(whole);
    f.show.tv = { ...f.show.tv, id: 9900012, name: "ZT Deep House" };
    f.season.tv.id = 9900014;
    return Object.assign(f, o);
  };
  out = await I.importSeason(deep({ rules: null, scores: null, episodes: [] }), { go: true });
  const depth = async () => (await q("SELECT s.set_up_at IS NOT NULL AS game, ss.cast_size, (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS cast, (SELECT count(*)::int FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') AS results FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [out.seasonId]))[0];
  let d = await depth();
  check(out.kept && !d.game && d.cast === 10 && !d.results, "listed: a show with its people, not a game yet", { out, d });
  const step1 = out.importId;
  out = await I.importSeason(deep({ episodes: [] }), { go: true });
  d = await depth();
  check(out.kept && d.game && d.cast === 10 && d.cast_size === 10 && !out.differs.length, "ready to play: how it's played goes in, its people are who they were", { out, d });
  const step2 = out.importId;
  out = await I.importSeason(deep({}), { go: true });
  d = await depth();
  check(out.kept && d.results >= 4 && !out.differs.length, "whole: what's happened goes in", { out, d });
  await I.takeBack(out.importId);
  await I.takeBack(step2);
  d = await depth();
  check(!d.game && d.cast === 10 && !d.results, "each step taken back leaves the one before", d);
  await I.takeBack(step1);
  check(!(await q("SELECT 1 FROM shows WHERE tvmaze_id = 9900012")).length, "and the first takes the show with it");

  // A season that came in as people where its show plays in teams of two (docs/PLAN-teams-of-two.md): made again as teams, while nobody has used it.
  const race = (o = {}) => {
    const f = deep({ episodes: [], ...o });
    f.show.tv = { ...f.show.tv, id: 9900032, name: "ZT Race House" };
    f.season.tv.id = 9900034;
    return f;
  };
  out = await I.importSeason(race(), { go: true });
  const [raceId, raceIn] = [out.seasonId, out.importId];
  await q("UPDATE rulebooks SET blocks = jsonb_set(blocks, '{cast,unit}', '\"pairs\"') WHERE season_id = $1", [raceId]);
  const teams = Array.from({ length: 5 }, (_, i) => [CAST[i * 2], CAST[i * 2 + 1]]);
  const asTeams = race();
  asTeams.cast.answer.castaways = teams.map(([a, b]) => ({ name: `${a.split(" ")[0]} & ${b.split(" ")[0]}`, two: [{ name: a, photoUrl: "https://example.com/a.jpg" }, { name: b, photoUrl: "" }], photoUrl: "https://example.com/t.jpg", bio: {} }));
  const teamsIn = async () => (await q("SELECT name, bio->'two' AS two FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [raceId]));
  const wasIn = JSON.stringify(await q("SELECT * FROM season_cast WHERE season_id = $1 ORDER BY id", [raceId]));
  out = await I.importSeason(asTeams, { go: false });
  check(!out.adds.length && out.differs.some((x) => x.what === "cast" && x.file === 5 && x.site === 10), "teams where the site has people: only said, unless the file says the site's are wrong", out);
  asTeams.cast.again = true;
  const follower = (await q('SELECT id FROM "user" LIMIT 1'))[0]?.id ?? (await q(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ('zt_race', 'ZT', 'zt_race@example.com', true, now(), now()) RETURNING id`))[0].id;
  await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true)", [follower, raceId]);
  out = await I.importSeason(asTeams, { go: true });
  check(!out.kept && /can't be made again: somebody follows it/.test(out.problems[0]) && (await teamsIn()).length === 10, "refused once somebody follows it, and nothing's changed", out);
  await q("DELETE FROM show_follows WHERE season_id = $1", [raceId]);
  out = await I.importSeason(asTeams, { go: true });
  let there = await teamsIn();
  check(out.kept && there.length === 5 && there.every((c) => c.two?.length === 2) && there[0].name === "Ada & Bea" && out.adds.includes("5 teams of two in it"), "nobody has used it: the people come out and the teams go in, each of the two by name", { out, there });
  const same = await I.importSeason(asTeams, { go: true });
  check(!same.adds.length && !same.problems.length && !same.differs.length, "the same file again changes nothing", same);
  await I.takeBack(out.importId);
  check(JSON.stringify(await q("SELECT * FROM season_cast WHERE season_id = $1 ORDER BY id", [raceId])) === wasIn, "taken back: the same people, as they were");
  await I.takeBack(raceIn);

  // Somebody who leaves and comes back, on a show whose rules bring people back; and somebody who arrives partway.
  const house = structuredClone(file);
  house.show.tv = { ...house.show.tv, id: 9900022, name: "ZT Way Back House" };
  house.season.tv.id = 9900024;
  house.rules.answer.twists = [...(house.rules.answer.twists ?? []), { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" }];
  const back1 = CAST[0];
  const said = (n, people, top = {}) => ({ ...compact(n), top: { summary: `Night ${n}.`, ...top }, people });
  const src9 = { sources: ["https://example.com/r"], confidence: "high" };
  const nights = (over = {}) => [
    said(1, { [back1]: gone() }),
    said(2, { [CAST[1]]: gone() }),
    said(3, { [back1]: { wayBackCameBack: "yes", [field]: "yes", ...src9 }, [CAST[2]]: gone() }),
    said(4, { [back1]: gone() }),
  ].map((c, i) => over[i + 1] ?? c);
  const both = (list) => new Map(list.map((c) => [c.episode, { a: structuredClone(c), b: structuredClone(c) }]));
  r = await M.readAnswers(house, both(nights()));
  check(!r.problems.length && !r.open.length && r.results.every((x) => x.agreed >= 1), "somebody comes back: what they do from then on is read", { problems: r.problems, open: r.open });
  check(/unless they come back/.test((await M.questions(house, ["episodes"])).ask[0].text) && !/unless they come back/.test(asked.ask.find((x) => x.name === "episodes").text), "and the question says so, only where the rules bring people back");
  out = await I.importSeason(r.file, { go: true });
  const did = (await q("SELECT episode_number AS n, kind, event_type AS e FROM season_decisions WHERE season_id = $1 AND castaway_name = $2 AND status = 'accepted' ORDER BY 1, 2", [out.seasonId, back1])).map((x) => `${x.n} ${x.e || x.kind}`);
  check(out.kept && ["1 elimination", "3 wayBackCameBack", `3 ${field}`, "4 elimination"].every((x) => did.includes(x)), "it all goes in, both times they left", { out, did });
  r = await M.readAnswers(house, both(nights({ 3: said(3, { [CAST[2]]: gone() }) })));
  check(r.problems.some((p) => /Episode 4: Ada Moat leaves again after leaving in Episode 1.*has to be settled/.test(p)), "a second exit with no return before it isn't taken", r.problems);
  r = await M.readAnswers(file, both(nights({ 3: said(3, { [back1]: { [field]: "yes", ...src9 }, [CAST[2]]: gone() }) })));
  check(r.problems.some((p) => /Ada Moat isn't in the episode/.test(p)), "where nothing brings people back, whoever left is still left out", r.problems);
  await I.takeBack(out.importId);
  r = await M.readAnswers(file, both(nights({ 3: said(3, { [CAST[2]]: gone() }, { formatState: { newcomers: [{ name: "Kit Late", replaces: null, group: null }] } }), 4: said(4, { [CAST[3]]: gone() }) })));
  check(r.problems.some((p) => /Kit Late \(Episode 3\)/.test(p)), "somebody who arrives and isn't in the cast is said, so they're added to it", r.problems);
  r = await M.readAnswers(file, both(nights({ 2: said(2, { [CAST[1]]: { nonsense: "yes", ...gone() } }), 3: said(3, { [CAST[2]]: { more: "yes", ...gone() } }), 4: said(4, { [CAST[3]]: gone() }) })));
  check(r.problems.some((p) => /Episode 2.*nonsense/.test(p)) && r.problems.some((p) => /Episode 3.*more/.test(p)), "what can't be read is said for every episode at once", r.problems);

  // ---- 9. who may call it ----
  const { POST } = lib("app/api/library/import/route.ts");
  const call = async (h) => (await POST(new Request("http://localhost/api/library/import", { method: "POST", headers: h, body: JSON.stringify({ file: announced }) }))).status;
  const key = { authorization: `Bearer ${process.env.LIBRARY_KEY}` };
  const here = { "x-forwarded-for": "127.0.0.1" };
  check((await call({ ...key, "x-forwarded-for": "203.0.113.9" })) === 404, "from outside, with the key: not found");
  check((await call({ ...key, "x-forwarded-for": "127.0.0.1, 203.0.113.9" })) === 404 && (await call(key)) === 404, "nor by saying it's from here, nor by saying nothing");
  check((await call(here)) === 401 && (await call({ ...here, authorization: "Bearer nope" })) === 401, "from here without the key, or with a wrong one: refused");
  check((await call({ ...key, ...here })) === 200, "from here with the key: answered");
  process.env.LIBRARY_KEY = "";
  check((await call({ ...here, authorization: "Bearer " })) === 503, "with no key set: nobody");

  void three;
  void R;
  await Promise.all(globalThis.__afterPending);
  await pool.end();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
