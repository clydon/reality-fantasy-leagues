/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The couch in the front page's phones (scripts/front/screens.js): Maya, Dev, Riley, Sam and you, with their own faces, in the middle of several shows, on the real app. It
// stands on every-show-world.js's shows (their own art and casts; WHAT HAPPENED IS MADE UP, so nothing here is how a real season went) and makes one couch of them.
//
//   node scripts/front/screens/couch.js up [--house=<database>] | severance | house (only that one again) | tonight (the same couch on another day)      a local database only, one of this piece's own (it's written all over)
//
//   race       The Amazing Race 39, its season over, everybody at their own pace in one game: you've seen 3 episodes, Dev 5, Maya 7
//   dance      Dancing with the Stars 35, six in, a new one tonight, a close race
//   bake       The Great British Bake Off 17, five in
//   ahead      The Traitors 6, nothing on yet
//   severance  Severance 2, watched by everybody and played by nobody: a story, for what the app is with one
//   house      Big Brother 28, fifteen in and you've one to watch: you're 38 minutes into it, and your friends were there before you
//
// Sign in as zt_es_alex (you), zt_es_riley (Maya), zt_es_jordan (Dev), zt_es_sam (Riley), zt_es_casey (Sam); password zt-pass-12345.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const ROOT = path.join(__dirname, "..", "..", "..");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const FACES = require("../../../src/front2/kit/faces.json");
const { sayOnNight } = require("../../dev-test/said-lines");
/** Who's who: the world's own names, and the front page's. */
const WHO = { alex: ["Alex", "you"], riley: ["Maya", "maya"], jordan: ["Dev", "dev"], sam: ["Riley", "riley"], casey: ["Sam", "sam"] };
const FILE = path.join(ROOT, ".ui-atlas", "every-show", "world.json");
const DAY = 86_400_000;
const MIN = 60_000;

/** What the race's game counts, and whose team is whose (by the world's own order), so it's close all the way: you're two behind Maya where you are, one behind where she is,
 *  and it's yours by two at the end. The world's results are the same every time, so this is too. */
const RACE = {
  points: { pitStopFirst: 12, expressPassPlayed: 11, roadsideAssistanceGot: 2, teamGetsTaskHelp: 3, driversSeatPicked: 5, pitStopLast: 0, teamHelpsAnotherTeam: 10, roadsideAssistancePlayed: 12, teamStrugglesWithRoadblock: -1, driversSeatAdvantagePlayed: 4, teamSwitchesDetour: 2, teamMakesNavigationMistake: 2, teamUsesWrongTransportation: 10, teamArgues: 2, teamReceivesPenalty: -1, teamCompletesTaskFirstTry: 11, driversSeatAdvantageGot: 9, teamHasEmotionalBreakdown: 5, finalLegFirst: 6 },
  seats: ["jordan", "sam", "alex", "riley"],
};

/** What's said along Big Brother's fifteenth, by the minute: what always happens on it, and nothing that did. */
const ALONG = [
  [3, "riley", "ok nobody text me for an hour"], [9, "casey", "why is everyone whispering in the pantry"], [16, "jordan", "I trust him less every week"], [22, "riley", "she said that to HIS FACE"],
  [27, "sam", "nobody in there has slept"], [31, "casey", "I would last one day in that house"], [34, "riley", "WHAT"], [35, "sam", "I had to pause it"], [36.4, "jordan", "I need a week to think about that"], [37.3, "casey", "pausing for snacks. and feelings"],
];
/** And on Dancing's chat, since the last one. */
const CHAT = [["riley", 40, "I have been robbed by three judges"], ["jordan", 38, "that was a 7?? that was a NINE"], ["sam", 30, "my captain fell over and still got more points than all of you"], ["casey", 9, "can we talk about the glitter"], ["riley", 3, "tonight. I'm coming for first"]];

/** Severance as the desk sets a story up: its characters, and rules that say nobody's voted out of it and nothing's scored unless somebody wants it to be. */
const STORY = {
  schema: 1, kind: "series", show: "Severance", start: "scripted", tagline: "Work stays at work", premise: "Office workers whose memories of work and home are kept apart begin to wonder what they do all day.",
  cast: { unit: "people", singular: "character", plural: "characters", usualSize: 8, properties: [], groups: { type: "sides", change: "never", singular: "Group" } },
  season: { phases: [{ id: "theSeason", name: "The Season", starts: { type: "episode", n: 1 }, changes: [], summary: "One story, an episode at a time." }], finale: { summary: "The season's story ends.", decidedBy: "nobody" } },
  waysOut: [{ id: "seasonEnds", name: "Season Ends", means: "ending" }], twists: [], leftOut: [],
  segments: [{ id: "theStory", name: "The Story", often: "everyEpisode", summary: "What happens in it.", decidedBy: "nobody", onTheLine: "nothing" }],
  customMoments: [{ id: "secretDiscovered", label: "Discovered a secret", short: "Found secret", counted: "eachTime", answeredBy: "research", reliability: "usually" }],
};
const CHARACTERS = ["Mark", "Helly", "Irving", "Dylan", "Milchick", "Cobel", "Burt", "Gemma"];

/** A story, watched by everybody and played by nobody. */
async function severance(pool, w, uid, couch) {
  const q = (...a) => pool.query(...a);
  const R = require("../../../db/rulebooks.js");
  const evening = (d) => new Date(new Date().setHours(20, 0, 0, 0) + d * DAY).toISOString();
  await q("DELETE FROM shows WHERE slug = 'zt-es-severance'");
  await q("DELETE FROM show_formats WHERE id = 'made-zt-es-severance'");
  const art = process.env.SCREENS_ART || "http://localhost:3172";
  const show = (await q("INSERT INTO shows (slug, name, kind, castaway_term, castaway_plural, tribe_term, format, art_url, backdrop_url, subreddit, created_by) VALUES ('zt-es-severance', 'Severance', 'series', 'Character', 'Characters', 'Group', 'survivor', $1, $2, 'SeveranceAppleTVPlus', $3) RETURNING id", [`${art}/severance-poster.webp`, `${art}/severance.webp`, uid.alex])).rows[0].id;
  const eps = 10;
  const sev = (await q("INSERT INTO show_seasons (show_id, season_number, status, premiere_date, finale_date, air_time, episode_count, episode_minutes, results_by) VALUES ($1, 2, 'completed', $2, $3, '21:00', $4, 50, 'admin') RETURNING id", [show, evening(-300).slice(0, 10), evening(-237).slice(0, 10), eps])).rows[0].id;
  for (let n = 1; n <= eps; n++) await q("INSERT INTO season_episodes (season_id, number, air_at, runtime_min, source) VALUES ($1, $2, $3, 50, 'admin')", [sev, n, evening(-300 + (n - 1) * 7)]);
  for (const [i, name] of CHARACTERS.entries()) await q("INSERT INTO season_cast (season_id, name, sort_order) VALUES ($1, $2, $3)", [sev, name, i]);
  await q("UPDATE show_seasons SET cast_approved_at = now(), cast_size = $2 WHERE id = $1", [sev, CHARACTERS.length]);
  const book = await R.createRulebook(pool, { name: "Severance 2", kind: "series", ownerKind: "season", seasonId: sev, status: "in_force", blocks: STORY, reviewStatus: "approved" });
  const saved = await R.saveBlocks(pool, book.id, STORY, null);
  if (saved.refused) throw new Error(`Severance's rules: ${JSON.stringify(saved.refused)}`);
  await q("INSERT INTO show_formats (id, name, status, proposal, data) VALUES ('made-zt-es-severance', 'Severance', 'approved', '{\"madeFrom\": \"rulebook\"}', $1)", [JSON.stringify({ ...saved.rulebook.compiled, id: "made-zt-es-severance" })]);
  await q("UPDATE shows SET format = 'made-zt-es-severance' WHERE id = $1", [show]);
  await q("UPDATE show_seasons SET rulebook_id = $2, rulebook_live = true WHERE id = $1", [sev, book.id]);
  for (const [who, n] of Object.entries({ alex: 6, riley: 8, jordan: 7, sam: 9, casey: 7 })) await q("INSERT INTO show_follows (user_id, season_id, seen_through, seen_at) VALUES ($1, $2, $3, now() - interval '1 day')", [uid[who], sev, n]);
  // (Somebody's word on it, which Home says is there and keeps for after.)
  await sayOnNight(pool, { seasonId: sev, episode: 7, ms: 34 * MIN, userId: uid.riley, couchId: couch, text: "WHAT", ago: "3 days" });
  w.severance = { on: { seasonId: sev, episodes: eps, episode: 7 } };
}

async function up() {
  const run = (a) => execFileSync(process.execPath, [path.join(ROOT, "scripts/dev-test/every-show-world.js"), ...a], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
  if (!process.argv.includes("--as-is")) {
    const source = `--source=${/\/([^/?]+)(\?|$)/.exec(DB)[1]}`;
    run(["down"]);
    run(["up", source, "--only=race,ahead"]);
    run(["up", source, "--only=dance,bake", "--stage=on"]);
  }
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: DB });
  const q = (...a) => pool.query(...a);
  const uid = Object.fromEntries((await q(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_es\\_%'`)).rows.map((r) => [r.username.slice(6), r.id]));
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
  const { renameEverywhere } = jiti("../../../src/lib/server/profile.ts");
  for (const [who, [name, key]] of Object.entries(WHO)) {
    await q(`UPDATE "user" SET name = $2 WHERE id = $1`, [uid[who], name]);
    await renameEverywhere(uid[who], name);
    await q("INSERT INTO user_settings (user_id, face, colour, tour_seen_at) VALUES ($1, $2, $3, now()) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3, tour_seen_at = now()", [uid[who], `own:${FACES[key][0]}`, FACES[key][1]]);
  }
  // One couch for all of it.
  const couch = w.race.whole.couchId;
  await q("UPDATE couches SET name = 'The Couch' WHERE id = $1", [couch]);
  for (const s of [w.race.whole, w.ahead.whole, w.dance.on, w.bake.on]) await q("UPDATE leagues SET couch_id = $1 WHERE id = ANY($2::uuid[])", [couch, Object.values(s.leagues)]);
  await q("DELETE FROM couches WHERE id <> $1 AND created_by = $2", [couch, uid.alex]);
  const called = { race: ["Pit Stop League", "Last Team Standing"], dance: ["Mirrorball League", "Outlast"], bake: ["Soggy Bottoms", "Outlast"] };
  for (const [k, stage] of [["race", "whole"], ["dance", "on"], ["bake", "on"]]) {
    await q("UPDATE leagues SET name = $2 WHERE id = $1", [w[k][stage].leagues.lineup, called[k][0]]);
    if (k !== "race") await q("DELETE FROM leagues WHERE id = $1", [w[k][stage].leagues.outlast]);
    else await q("DELETE FROM leagues WHERE id = $1", [w[k][stage].leagues.outlast]);
  }
  // Where everybody is.
  const at = { race: [w.race.whole, { alex: 3, riley: 7, jordan: 5, sam: 6, casey: 4 }], dance: [w.dance.on, { alex: 6, riley: 6, jordan: 6, sam: 6, casey: 5 }], bake: [w.bake.on, { alex: 4, riley: 5, jordan: 5, sam: 3, casey: 5 }], ahead: [w.ahead.whole, { alex: 0, riley: 0, jordan: 0, sam: 0, casey: 0 }] };
  const see = async (seasonId, marks, leagues) => {
    for (const [who, n] of Object.entries(marks)) {
      await q("INSERT INTO show_follows (user_id, season_id, seen_through, seen_at) VALUES ($1, $2, $3, now() - interval '1 day') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, seen_at = now() - interval '1 day'", [uid[who], seasonId, n]);
      await q("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1 AND league_id = ANY($3::uuid[])", [uid[who], n, leagues]);
    }
  };
  for (const [s, marks] of Object.values(at)) await see(s.seasonId, marks, Object.values(s.leagues));
  // The race: each at their own pace, one game (show-games-world.js atOwnPace).
  {
    const id = w.race.whole.leagues.lineup;
    const { state: s } = (await q("SELECT state FROM leagues WHERE id = $1", [id])).rows[0];
    const seats = (await q("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [id])).rows;
    s.settings.ownPace = true;
    s.settings.eventPoints = RACE.points;
    for (const [i, who] of RACE.seats.entries()) {
      const p = s.players[i];
      p.name = WHO[who][0];
      seats.find((r) => r.user_id === uid[who]).player_id = p.id;
    }
    await q("DELETE FROM league_memberships WHERE league_id = $1", [id]);
    for (const r of seats) await q("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [id, r.user_id, r.player_id, r.user_id === uid.alex ? "commissioner" : "member", at.race[1][Object.keys(uid).find((x) => uid[x] === r.user_id)]]);
    for (const r of seats) {
      const who = Object.keys(uid).find((x) => uid[x] === r.user_id);
      s.players.find((p) => p.id === r.player_id).lateJoin = { startEpisode: 1, catchingUp: true, seenThrough: at.race[1][who] };
    }
    for (const e of s.episodes) delete e.lineupsLocked;
    await q("UPDATE leagues SET state = $2 WHERE id = $1", [id, JSON.stringify(s)]);
  }
  await tonight(q, w);
  await q("DELETE FROM chat_messages WHERE couch_id = $1", [couch]);
  for (const [who, hours, text] of CHAT) await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, author_seen, created_at) VALUES ($1, $2, $3, $4, 'message', $5, 6, now() - make_interval(mins => $6))", [couch, w.dance.on.seasonId, uid[who], WHO[who][0], text, hours * 60]);

  await severance(pool, w, uid, couch);
  w.couch = couch;
  w.users = uid;
  await q("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(uid)]);
  fs.writeFileSync(FILE, JSON.stringify(w, null, 1));
  await house(pool, w, SOURCE);
  await pool.end();
  console.log("the couch is up");
}
/** Dancing's next one is tonight, and Bake Off's in two days: by the day it's run. */
async function tonight(q, w) {
  const evening = (d) => new Date(new Date().setHours(20, 0, 0, 0) + d * DAY).toISOString();
  const airs = async (s, next, d) => {
    for (let n = 1; n <= s.episodes; n++) await q("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [s.seasonId, n, evening(d + (n - next) * 7)]);
    await q("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date WHERE id = $1", [s.seasonId, evening(d + (1 - next) * 7)]);
  };
  await airs(w.dance.on, 7, 0);
  await airs(w.bake.on, 6, 2);
}
/** Big Brother 28, fifteen in: everybody's seen the fifteenth but you, and it's on your television now. `source`: a copy that has its rules (the newest backup's may not). */
async function house(pool, w, source) {
  const q = (...a) => pool.query(...a);
  execFileSync(process.execPath, [path.join(ROOT, "scripts/dev-test/every-show-world.js"), "up", `--source=${source}`, "--only=house", "--stage=on"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
  const s = (w.house = JSON.parse(fs.readFileSync(FILE, "utf8")).house).on;
  const uid = w.users;
  await q("UPDATE leagues SET couch_id = $1 WHERE id = ANY($2::uuid[])", [w.couch, Object.values(s.leagues)]);
  await q("DELETE FROM couches WHERE id <> $1 AND created_by = $2", [w.couch, uid.alex]);
  await q("DELETE FROM leagues WHERE id = $1", [s.leagues.outlast]);
  await q("UPDATE leagues SET name = 'House Rules' WHERE id = $1", [s.leagues.lineup]);
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
  const { renameEverywhere } = jiti("../../../src/lib/server/profile.ts");
  for (const [who, [name]] of Object.entries(WHO)) await renameEverywhere(uid[who], name);
  const n = s.through;
  for (const [who, seen] of Object.entries({ alex: n - 1, riley: n, jordan: n, sam: n, casey: n })) {
    await q("UPDATE show_follows SET seen_through = $3, seen_at = now() - interval '2 days' WHERE user_id = $1 AND season_id = $2", [uid[who], s.seasonId, seen]);
    await q("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [uid[who], s.leagues.lineup, seen]);
  }
  await q("UPDATE shows SET subreddit = 'BigBrother' WHERE slug = 'zt-es-house-on'");
  await q("DELETE FROM chat_messages WHERE season_id = $1", [s.seasonId]);
  for (const [m, who, text] of ALONG) await sayOnNight(pool, { seasonId: s.seasonId, episode: n, ms: m * MIN, userId: uid[who], couchId: w.couch, text, ago: "2 days" });
  // Two things you scored early on in it: Tonight's door has a count. (A friend's you haven't opened would hold what's said after it, as it should.) (Who they're of is far up the talk by the time it's copied: it's made up, about real people.)
  const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [s.seasonId])).rows.map((r) => r.name);
  for (const [who, moment, m, i] of [["alex", "wasHaveNot", 5, 3], ["alex", "wasHaveNot", 6, 5]]) {
    const { rows } = await q("INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, $2, $3, $4, 'event', $4, $5) RETURNING id", [s.seasonId, n, w.couch, moment, [cast[i]]]);
    await q("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, 'stream')", [rows[0].id, uid[who], m * MIN]);
  }
  await q("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(uid)]);
  w.along = { seasonId: s.seasonId, episode: n, sub: "BigBrother", title: `Big Brother - S28E${n} - Episode Discussion` };
  fs.writeFileSync(FILE, JSON.stringify(w, null, 1));
}
/** Your clock on it, running from there; and Dev's and Sam's near it, watching it again. */
async function watching(q, w, minute) {
  const { seasonId, episode } = w.along;
  await q("DELETE FROM watch_sessions WHERE season_id = $1", [seasonId]);
  for (const [who, off] of [["jordan", -0.6], ["casey", 0.4]]) {
    const { rows } = await q("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, $2, $3, $4, 'stream', $5, now()) RETURNING id", [seasonId, episode, w.couch, w.users[who], Math.round((minute + off) * MIN)]);
    await q("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '2 hours')", [rows[0].id, w.users[who]]);
  }
}
/** Where Big Brother's rules are: a copy on the same Postgres that has them (--house=<database>). */
const SOURCE = (process.argv.find((a) => a.startsWith("--house=")) ?? "--house=rfl_games_home").slice(8);
/** Only that one again, on the couch that's up. */
async function again() {
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: DB });
  if (process.argv[2] === "house") await house(pool, w, SOURCE);
  // Another day: the dates moved up to it, and the door's own shows (door.js up), which would be on this couch's Home as well, off it.
  else if (process.argv[2] === "tonight") {
    const q = (...a) => pool.query(...a);
    await tonight(q, w);
    for (const [k, d] of Object.entries(w.door ?? {})) if (k !== "house") {
      await q("DELETE FROM show_follows WHERE season_id = $1", [d.seasonId]);
      await q("DELETE FROM watch_sessions WHERE season_id = $1", [d.seasonId]);
      await q("DELETE FROM leagues WHERE id = $1", [d.league]);
    }
  }
  else {
    await severance(pool, w, w.users, w.couch);
    fs.writeFileSync(FILE, JSON.stringify(w, null, 1));
  }
  await pool.end();
  console.log(`${process.argv[2]} is up again`);
}
module.exports = { FILE, WHO, watching };
if (require.main === module) (["severance", "house", "tonight"].includes(process.argv[2]) ? again() : up()).then(() => process.exit(0), (e) => (console.error(e), process.exit(1)));
