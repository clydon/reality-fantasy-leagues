// Dev-only: a story's season to play "What happens next?" on (docs/PLAN-story-games.md): ZT Clinic, a made-up hospital comedy with a scripted show's rules (the library's Scrubs), eight people in
// it, eight episodes a week apart with the first `aired` of them out; a couch of three (ada, who starts games, rose and mo), a fourth on another couch (lee), all following it from the start.
//
//   node scripts/dev-test/story-fixture.js up [--aired=4] [--season=<an existing season's id>] [--told] [--old] [--contest]     create it (or put the people on that season), print the logins
//   node scripts/dev-test/story-fixture.js down                                                      remove every row it made
//
// `--told`: every episode that's out has a title and a write-up, and results; Ellie and Turner got together in Episode 2, and Nora was written out in Episode 3. `--old`: that, and its rules as our AI wrote them before a story kept only what
// recaps can be trusted with (PLAN-story-games.md, "What a story keeps of its people"): eight small moments more, compiled in, and results that have them.
// `--contest`: ZT Isle in its place, a made-up competition with a vote every episode (Survivor's own rules as our blocks have them), ten people on two teams, eight episodes; every one that's out is
// written up and has its results.
// `people` (the module's own, with contest): how many are in it, 4 to 26; `photo`: each one's picture, from their name.
// `comers` (the module's own, with contest): somebody who's in the season's list from the start and only comes in at Episode 5, Zed Later, whom everybody calls Zeebo; and a team nobody's on till Episode 6,
// Quorn. Both are in its results from then on, and in what our research said of those two episodes. COMERS is what to look for.
//
// Also a module: `const { up, down, PASSWORD, username } = require("./story-fixture")`; up resolves { seasonId, couchId, otherCouch, users }. Keyed on zt-st- slugs and zt_st_ usernames, so
// down can't touch real data. Refuses a database that isn't on this PC.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");
const { createRulebook } = require("../../db/rulebooks.js");
const { compileRulebook } = require("../../src/lib/game/formats/rulebook-compile.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { templateBlocks } = jiti("../../src/lib/game/make-game.ts");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const PEOPLE = ["ada", "rose", "mo", "lee"];
const username = (who) => `zt_st_${who}`;
const SLUG = "zt-st-clinic";
const CAST = [
  ["Dr. Jon \"J.B.\" Dolan", "J.B."], ["Dr. Perry Cobb", "Dr. Cobb"], ["Ellie Rudd", null], ["Turner Case", null], ["Carmen Ruiz", null], ["Dr. Bob Kells", "Dr. Kells"], ["The Porter", null], ["Nora Vane", null],
];
const PLAYED_BY = ["Sam Orr", "Rose Quill", "Kim Dale", "Dev Marsh", "Ana Pell", "Mo Finch", "Lou Tran", "Jo Beck"];
/** What happened, an episode each: the write-up, its line, and (kind, who, what) of its results. The last two are never seen by anybody in a check that stops at Episode 2 or 3. */
const STORY = [
  ["The First Day", "Ellie starts at the clinic", "Dr. Cobb hires Ellie on a bad day and regrets it by lunch. She treats the wrong Mr. Lane, and J.B. covers for her. The Porter sees everything."],
  ["The Long Night", "Ellie and Turner get stuck", "Ellie and Turner get stuck in the lift until morning. They come out holding hands. Dr. Kells pretends not to notice.", ["event", "Ellie Rudd", "gotTogether"], ["event", "Turner Case", "gotTogether"]],
  ["Nora's Letter", "Nora leaves for good", "Nora takes a job in another city and says goodbye to everybody but Carmen. Carmen finds the letter in her locker.", ["elimination", "Nora Vane", "Character Written Out"]],
  ["The Fire Drill", "J.B. tells the truth", "J.B. tells Dr. Cobb who really broke the scanner. Turner stops talking to him."],
  ["ZT AHEAD FIVE", "ZT AHEAD FIVE", "ZT AHEAD FIVE Ellie leaves Turner."], ["ZT AHEAD SIX", "ZT AHEAD SIX", "ZT AHEAD SIX The Porter was a doctor all along."],
];
/** ZT Isle's: who's in it, by team, and its episodes: the write-up, who went, and (who, what) of the rest, by the moments' ids in its rules. Nobody in it is anybody. */
const ISLE_CAST = [["Sam Orr", "Orla"], ["Rose Quill", "Orla"], ["Kim Dale", "Orla"], ["Dev Marsh", "Orla"], ["Ana Pell", "Orla"], ["Mo Finch", "Tarn"], ["Lou Tran", "Tarn"], ["Jo Beck", "Tarn"], ["Vic Hale", "Tarn"], ["Bea Lund", "Tarn"]];
const ISLE = [
  ["Ashore", "Jo is first to go", "Orla won the first challenge at Zeal Cove. Mo argued with Jo about the shelter, and Tarn voted Jo out.", "Jo Beck", ["Rose Quill", "advantagesGot"]],
  ["The Long Swim", "Vic pays for a bad guess", "Tarn lost again. Vic told Lou he had an idol when he didn't, and Lou told everybody. Rose found another clue on the rocks.", "Vic Hale", ["Rose Quill", "exileWent"], ["Lou Tran", "advantagesGot"]],
  ["Salt", "Kim sides against Dev", "Orla lost its first challenge, and Kim promised Sam she'd vote with him. Dev found out. Ana was voted out, and Dev stopped talking to Kim.", "Ana Pell", ["Mo Finch", "rewardChallengeWon"], ["Dev Marsh", "tribalCouncilSurvivedVotes"]],
  ["Low Tide", "Lou plays an idol for nothing", "Tarn lost, and Lou played an idol nobody had voted against. Bea was voted out.", "Bea Lund", ["Lou Tran", "advantagesPlayed"], ["Kim Dale", "advantagesGot"]],
  ["One Fire", "ZT AHEAD FIVE", "ZT AHEAD FIVE Dev won immunity and Sam was voted out.", "Sam Orr", ["Dev Marsh", "immunityChallengeWon"]], ["Six", "ZT AHEAD SIX", "ZT AHEAD SIX Dev won immunity again and Lou was voted out.", "Lou Tran", ["Dev Marsh", "immunityChallengeWon"]],
  ["Seven", "ZT AHEAD SEVEN", "ZT AHEAD SEVEN Rose won immunity and Kim was voted out.", "Kim Dale", ["Rose Quill", "immunityChallengeWon"]], ["Eight", "ZT AHEAD EIGHT", "ZT AHEAD EIGHT Mo beat Rose and Dev.", null],
];
/** More for a bigger cast (`people`), as made up as the rest; the four who leave first are in however few there are. */
const MORE_CAST = ["Ivy Stone", "Gus Pike", "Nia Frost", "Otto Lane", "Pia Holt", "Ned Birch", "Tess Moor", "Hugo Vale", "Cleo Marsh", "Finn Ash", "Wren Cole", "Abe Lark", "Dot Reed", "Max Thorn", "June Fell", "Ravi Dunn"];
const isleCast = (n) => (n ? [...["Jo Beck", "Vic Hale", "Ana Pell", "Bea Lund"].map((x) => ISLE_CAST.find((c) => c[0] === x)), ...ISLE_CAST.filter(([x]) => !["Jo Beck", "Vic Hale", "Ana Pell", "Bea Lund"].includes(x)), ...MORE_CAST.map((x, i) => [x, i % 2 ? "Orla" : "Tarn"])].slice(0, n) : ISLE_CAST);
/** Who and what isn't there till later (`comers`): no word of these is anybody's at Episode 4. */
const COMERS = /Zed Later|Zeebo|Quorn|ZT AHEAD/i;
const COMES = [
  [5, "event", "Zed Later", "advantagesGot"], [6, "event", "Zed Later", "rewardChallengeWon"], [7, "event", "Zed Later", "immunityChallengeWon"],
  ...["Rose Quill", "Dev Marsh", "Zed Later"].map((who) => [6, "group", who, "Quorn"]),
];
const comersIn = async (pool, seasonId) => {
  await pool.query("INSERT INTO season_cast (season_id, name, goes_by, tribe_name, sort_order) VALUES ($1, 'Zed Later', 'Zeebo', 'Tarn', 3)", [seasonId]);
  for (const [n, kind, name, what] of COMES)
    await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, confidence, from_research, status, locked_at, decided_at) VALUES ($1, $2, $3, $4, $5, $6, 'high', true, 'accepted', now(), now())", [seasonId, n, kind, name, kind === "group" ? what : "", kind === "event" ? what : ""]);
  const said = { 5: { newcomers: [{ name: "Zed Later", replaces: null, group: "Tarn" }] }, 6: { playedAs: "teams", groups: [{ name: "Quorn", members: ["Rose Quill", "Dev Marsh", "Zed Later"] }, { name: "Orla", members: ["Kim Dale"] }, { name: "Tarn", members: ["Mo Finch", "Lou Tran"] }], alone: [], newcomers: [], wentHomeAs: "individuals", changes: [{ kind: "teams-formed", from: 6, when: "start", what: "Quorn formed", sure: "high" }] } };
  for (const [n, formatState] of Object.entries(said))
    for (const source of ["bot", "combined"])
      await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, source, payload, provenance) SELECT show_id, season_number, $2, $3, $4::jsonb, '{\"zt\":\"yes\"}'::jsonb FROM show_seasons WHERE id = $1", [seasonId, Number(n), source, JSON.stringify({ castaways: [], formatState })]);
};
/** What our AI had a story count, and who it said did it. */
const OLD_MOMENTS = [
  ["patientSaved", "Saved a patient", "eachTime"], ["medicalMistake", "Made a medical mistake", "eachTime"], ["characterInDangerSurvives", "Was in danger and survived", "yesNo"], ["secretDiscovered", "Discovered a secret", "eachTime"],
  ["friendshipBegins", "Began a friendship", "yesNo"], ["argument", "Got in an argument", "eachTime"],
].map(([mid, label, counted]) => ({ id: mid, label, short: label.length <= 24 ? label : "Survived danger", counted, answeredBy: "research", reliability: "usually" }));
const OLD_RESULTS = [[1, "Ellie Rudd", "medicalMistake", 2], [1, "Dr. Perry Cobb", "argument", 1], [1, "Ellie Rudd", "friendshipBegins", 1], [2, "Turner Case", "secretDiscovered", 1], [2, "Dr. Bob Kells", "patientSaved", 1], [3, "Carmen Ruiz", "secretDiscovered", 1], [4, "Turner Case", "argument", 1]];
const id = () => crypto.randomUUID().replace(/-/g, "");
const local = () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-fixture works on a database on this PC only");
};

async function down(pool) {
  local();
  const { rows } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_st\\_%'`);
  const ids = rows.map((r) => r.id);
  await pool.query("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by = ANY($1::text[])) OR created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM couches WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM story_questions WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE 'zt-st-%')");
  await pool.query("DELETE FROM episode_research WHERE show_id IN (SELECT id FROM shows WHERE slug LIKE 'zt-st-%')");
  await pool.query("DELETE FROM show_seasons WHERE show_id IN (SELECT id FROM shows WHERE slug LIKE 'zt-st-%')");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-st-%'");
  await pool.query("DELETE FROM rulebooks WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM show_formats WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query('DELETE FROM "user" WHERE id = ANY($1::text[])', [ids]);
}

async function up(pool, { aired = 4, episodes = 8, season = null, old = false, told = old, contest = false, comers = false, people = null, photo = null } = {}) {
  const isle0 = isleCast(people);
  local();
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const users = {};
  for (const who of PEOPLE) {
    users[who] = id();
    const name = who[0].toUpperCase() + who.slice(1);
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, 'user', now(), now())`, [users[who], name, `${username(who)}@example.invalid`, username(who)]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[who], hash]);
  }
  await pool.query("INSERT INTO user_settings (user_id) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING", [Object.values(users)]);
  let seasonId = season;
  if (!seasonId) {
    const NAME = contest ? "ZT Isle" : "ZT Clinic";
    const blocks = { ...templateBlocks(contest ? { from: "builtin", id: "survivor" } : { from: "library", id: "scrubs" }), show: NAME };
    if (!contest && blocks.start !== "scripted") throw new Error("the library's Scrubs isn't a story any more");
    if (old) Object.assign(blocks, { customMoments: [...OLD_MOMENTS, ...blocks.customMoments.map((m) => ({ ...m }))], points: undefined, watchFor: undefined });
    if (old) for (const k of ["points", "watchFor"]) delete blocks[k];
    const { data, problems } = compileRulebook(old ? { ...blocks, everything: true } : blocks, { aliases: {}, reader: "research", base: null, phaseStarts: {}, id: contest ? "made-zt-st-isle" : "made-zt-st-clinic" });
    if (problems.length) throw new Error(problems[0]);
    await pool.query("INSERT INTO show_formats (id, name, status, proposal, data, created_by) VALUES ($1, $4, 'approved', '{}'::jsonb, $2, $3) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data", [data.id, JSON.stringify(data), users.ada, NAME]);
    const show = await one("INSERT INTO shows (slug, name, kind, format, castaway_term, tribe_term, set_up_at, created_by) VALUES ($1, $4, $5, $2, $6, $7, now(), $3) RETURNING id", [contest ? "zt-st-isle" : SLUG, data.id, users.ada, NAME, contest ? "competition" : "series", contest ? "Castaway" : "Character", contest ? "Tribe" : "Group"]);
    // Weekly at 8 PM Eastern, the last one out two days ago.
    const at = (n) => new Date(Date.now() - 2 * 86_400_000 + (n - aired) * 7 * 86_400_000);
    seasonId = (
      await one(
        `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, episode_minutes, episode_count, cast_size, cast_approved_at, cast_locked_at, bot_research_on)
         VALUES ($1, 1, $2, $3, '20:00', 'America/New_York', 30, $4, $5, now(), now(), false) RETURNING id`,
        [show.id, aired >= episodes ? "completed" : "airing", at(1).toISOString().slice(0, 10), episodes, contest ? isle0.length : CAST.length]
      )
    ).id;
    for (let n = 1; n <= episodes; n++) {
      const [title, headline, summary] = (contest ? ISLE[n - 1] : told && STORY[n - 1]) || [];
      const out = n <= aired && !!summary;
      await pool.query("INSERT INTO season_episodes (season_id, number, air_at, title, headline, summary, summary_at) VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6::text IS NULL THEN NULL ELSE now() END)", [seasonId, n, at(n).toISOString(), title ?? null, out ? headline : null, out ? summary : null]);
    }
    const isle = ISLE.flatMap(([, , , out, ...of], i) => [...(out ? [[i + 1, "elimination", out, "Voted out", null]] : []), ...of.map(([name, what]) => [i + 1, "event", name, what, null])]);
    const did = contest ? isle.filter(([n, , who]) => n <= aired && isle0.some(([x]) => x === who)) : [...(told ? STORY : []).flatMap(([, , , ...of], i) => of.map(([kind, name, what]) => [i + 1, kind, name, what, null])), ...(old ? OLD_RESULTS.map(([n, name, what, times]) => [n, "event", name, what, times]) : [])].filter(([n]) => n <= aired);
    for (const [n, kind, name, what, times] of did)
      await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, units, confidence, from_research, status, fact_status, decided_at) VALUES ($1, $2, $3, $4, $5, $6, $7, 'high', true, 'accepted', 'canonical', now())", [seasonId, n, kind, name, kind === "elimination" ? what : "", kind === "event" ? what : "", times]);
    // (Settled, so they go into a game as any season's do.)
    if (contest) await pool.query("UPDATE season_decisions SET locked_at = now(), fact_status = NULL WHERE season_id = $1", [seasonId]);
    const book = await createRulebook(pool, { name: `${NAME} 1`, kind: contest ? "competition" : "series", ownerKind: "season", seasonId, isTemplate: false, status: "in_force", parentKind: "none", reader: "research", blocks, compiled: data, compiledSource: "blocks", base: null, reviewStatus: "reviewed", createdBy: users.ada });
    await pool.query("UPDATE show_seasons SET rulebook_id = $2, rulebook_live = true WHERE id = $1", [seasonId, book.id]);
    for (const [i, [name, tribe]] of (contest ? isle0 : []).entries()) await pool.query("INSERT INTO season_cast (season_id, name, tribe_name, sort_order, photo_url) VALUES ($1, $2, $3, $4, $5)", [seasonId, name, tribe, i, photo ? photo(name) : null]);
    if (contest && comers) await comersIn(pool, seasonId);
    for (const [i, [name, goesBy]] of (contest ? [] : CAST).entries()) await pool.query("INSERT INTO season_cast (season_id, name, goes_by, sort_order, bio) VALUES ($1, $2, $3, $4, $5)", [seasonId, name, goesBy, i, JSON.stringify({ playedBy: PLAYED_BY[i] })]);
  }
  const couch = async (name, who) => {
    const c = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [name, users[who[0]]]);
    for (const [i, w] of who.entries()) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [c.id, users[w], i ? "member" : "owner"]);
    return c.id;
  };
  const couchId = await couch("ZT Story", ["ada", "rose", "mo"]);
  const otherCouch = await couch("ZT Elsewhere", ["lee"]);
  for (const who of PEOPLE) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, keep_up) VALUES ($1, $2, 0, 'off') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 0, keep_up = 'off'", [users[who], seasonId]);
  return { seasonId, couchId, otherCouch, users };
}

module.exports = { up, down, PASSWORD, PEOPLE, username, COMERS };

if (require.main === module) {
  const [, , cmd, ...rest] = process.argv;
  const opt = (k) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const pool = new Pool({ connectionString: DB });
  (cmd === "down" ? down(pool).then(() => console.log("down")) : up(pool, { ...(opt("aired") ? { aired: Number(opt("aired")) } : {}), ...(opt("season") ? { season: opt("season") } : {}), old: rest.includes("--old"), contest: rest.includes("--contest"), ...(rest.includes("--told") ? { told: true } : {}) }).then((x) => console.log(JSON.stringify({ ...x, password: PASSWORD, sign: PEOPLE.map(username) }, null, 1))))
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => pool.end());
}
