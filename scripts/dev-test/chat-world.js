/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couch's one Chat (docs/PLAN-talk.md slice 4), to look at: talk-night.js's couch on Survivor 51 through Episode 11, with a second show
// some of them watch, a third nobody's said a word about, and a sport's game two of them follow. The people and what they say are made up.
//
//   node scripts/dev-test/chat-world.js up [--case=few|busy|quiet|sport|long|none|waits]     the couch up; what was said put on it
//   node scripts/dev-test/chat-world.js say --case=<case>                         the couch as it is, another case
//   node scripts/dev-test/chat-world.js shots <outDir> [--as=before] [--only=few,busy]   the pages at 390 (and 320), every case, or before slice 4's page
//   node scripts/dev-test/chat-world.js slow <outDir> [--held=11]                 Chat while its read is held back: 1, 4 and 10 seconds, then whole
//   node scripts/dev-test/chat-world.js down
//
//   few     an ordinary week: four or five lines on each of two nights, one on the other show, and what was said since
//   busy    a finale's worth: talk-night.js's forty lines on Episode 11
//   quiet   nobody's said a thing
//   sport   the week of few, and a game talked about
//   none    the week of few, and Casey watches none of the shows any more
//   waits   the week of few, and something of yours to the couch that Sam can't read yet
//   long    long names, long lines, a GIF, a run of three, somebody who's left, a hundred lines behind them
//
// Alex, Riley and Jordan have seen Episode 11; Casey too, and watches only that show; Sam's on 10. On The Traitors, Alex has seen 4, Riley 4, Jordan 2.
// Needs what talk-night.js needs. check-new-chat.js drives it. With no server and no build: `node scripts/dev-test/page-here.js --port=3134`, then
// BASE=http://127.0.0.1:3134 on any of these (--root=<a checkout from before> there, and --as=before here, for what it was).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const nf = require("./new-fixture");
const night = require("./talk-night");
const { sayOnNight } = require("./said-lines");

const QUIET = "zt-nd-quiet";
const LEAGUE = "football/nfl";
const GAME = "zt70001";
const EP = night.EP;
const t = (s) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0) * 1000;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const TEN = [
  ["riley", "31:05", "Who gave him the machete"],
  ["alex", "31:20", "Nobody gave him the machete"],
  ["casey", "1:19:02", "I've had her on my team since September", { emoji: { "💀": ["alex"] } }],
  ["riley", "1:19:40", "Me too. We did this to ourselves", { answers: "I've had her on my team since September" }],
];
const TRAITORS = [
  ["riley", "14:20", "He's lying. Look at his hands"],
  ["alex", "14:41", "You say that about everybody's hands"],
  ["riley", "52:10", "I called this in week two and nobody listened", { emoji: { "👏": ["alex"] } }],
];
/** What's said between: [who, how long before Episode 11 aired, words, { on: a show (none: to the couch), hold: the show it waits for }]. (Before slice 4 there was no
 *  saying it to the couch: `--as=before` has them on a show.) */
const SINCE = [
  ["riley", "54 hours", "Still thinking about that vote", { on: "survivor" }],
  ["jordan", "30 hours", "Dinner at mine before the finale? I'll cook", {}],
  ["alex", "29 hours", "Only if it isn't rice", {}],
  ["riley", "6 hours", "Bringing the good crisps", { hold: "traitors" }],
];

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

async function up(pool) {
  await downQuiet(pool);
  const w = await night.up(pool);
  const q = (s, v) => pool.query(s, v).then((r) => r.rows);
  // As a person would see them named: this is for looking at.
  await q("UPDATE shows SET name = 'Survivor' WHERE slug = 'zt-nd-survivor'");
  await q("UPDATE shows SET name = 'The Traitors' WHERE slug = 'zt-nd-traitors'");
  await q("UPDATE couches SET name = 'Couch Club' WHERE id = $1", [w.couchId]);
  // (The database's day turns over at 7 PM here, and from then on the couch's last episode is tonight's: a day earlier, it's out and talked about.)
  await q("UPDATE show_seasons SET premiere_date = premiere_date - 1 WHERE id = $1 AND ((premiere_date + 7 * ($2::int - 1)) + air_time) AT TIME ZONE COALESCE(air_tz, 'America/New_York') > now() - interval '4 hours'", [w.seasonId, EP]);
  // Its Episode 4 the evening before Survivor's 11.
  await q("UPDATE show_seasons SET premiere_date = (SELECT premiere_date + 7 * ($2::int - 1) - 22 FROM show_seasons WHERE id = $3) WHERE id = $1", [w.traitorsSeasonId, EP, w.seasonId]);
  await q("DELETE FROM show_follows WHERE season_id = $1", [w.traitorsSeasonId]);
  const follow = (who, season, seen) => q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true, private = false", [w.users[who], season, seen]);
  for (const [who, seen] of [["alex", 4], ["riley", 4], ["jordan", 2]]) await follow(who, w.traitorsSeasonId, seen);
  // A third, that two of them watch and nobody's talked about.
  const [show] = await q("INSERT INTO shows (slug, name, created_by) VALUES ($1, 'The Challenge', $2) RETURNING id", [QUIET, w.users.alex]);
  const [quiet] = await q("INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, episode_count) VALUES ($1, 41, 'airing', current_date - 20, '20:00', 'America/New_York', 12) RETURNING id", [show.id]);
  await require("./fixture-art").borrow(pool, QUIET, "the-challenge");
  await q("UPDATE shows SET castaway_term = 'player', castaway_plural = 'players' WHERE id = $1", [show.id]);
  // The Home everybody has.
  await q("UPDATE user_settings SET hub = NULL WHERE user_id = ANY($1::text[])", [Object.values(w.users)]);
  for (const [who, seen] of [["alex", 3], ["riley", 3]]) await follow(who, quiet.id, seen);
  w.quietSeasonId = quiet.id;
  return w;
}

/** The couch that's up. */
async function found(pool) {
  const one = async (sql, v) => (await pool.query(sql, v)).rows[0];
  const { rows: users } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const season = async (slug) => (await one("SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1", [slug]))?.id;
  const w = { users: Object.fromEntries(users.map((u) => [u.username.slice(6), u.id])), seasonId: await season("zt-nd-survivor"), traitorsSeasonId: await season("zt-nd-traitors"), quietSeasonId: await season(QUIET) };
  w.couchId = (await one("SELECT couch_id AS id FROM couch_members WHERE user_id = $1 AND couch_id IN (SELECT id FROM couches WHERE name = 'Couch Club')", [w.users.alex]))?.id;
  if (!w.quietSeasonId || !w.couchId) throw new Error("no couch up: chat-world.js up first");
  return w;
}

/** Everything said, for a case; what was there before goes. */
async function say(pool, w, name) {
  if (!["few", "busy", "quiet", "sport", "long", "none", "waits"].includes(name)) throw new Error("--case is few, busy, quiet, sport, long, none or waits");
  const q = (s, v) => pool.query(s, v).then((r) => r.rows);
  await night.say(pool, w, name === "busy" || name === "quiet" ? (name === "busy" ? "busy" : "empty") : "few");
  await q("DELETE FROM chat_messages WHERE couch_id = $1 AND season_id IS DISTINCT FROM $2", [w.couchId, w.seasonId]);
  await q("DELETE FROM couch_chat_reads WHERE couch_id = $1", [w.couchId]);
  await q("DELETE FROM league_chat_reads WHERE couch_id = $1", [w.couchId]);
  await q("UPDATE couch_members SET chat_read_at = NULL WHERE couch_id = $1", [w.couchId]);
  await q("DELETE FROM league_follows WHERE league = $1 AND user_id = ANY($2::text[])", [LEAGUE, Object.values(w.users)]);
  await q("UPDATE show_follows SET following = $2 WHERE user_id = $1 AND season_id = $3", [w.users.casey, name !== "none", w.seasonId]);
  if (name === "quiet") return new Map();
  // A night's lines as they were said: at their minute after it aired, and what came after it the next morning.
  const aired = async (season, n) => (await q("SELECT ((premiere_date + 7 * ($2::int - 1)) + air_time) AT TIME ZONE COALESCE(air_tz, 'America/New_York') AS at FROM show_seasons WHERE id = $1", [season, n]))[0].at;
  const at11 = await aired(w.seasonId, EP);
  await q("UPDATE chat_messages SET created_at = $2::timestamptz + make_interval(secs => COALESCE(at_ms, 0) / 1000.0) + CASE WHEN at_ms IS NULL THEN interval '100 minutes' + (created_at - (now() - interval '600 minutes')) ELSE interval '0' END WHERE season_id = $1", [w.seasonId, at11]);
  const ids = new Map();
  const onNight = async (season, episode, lines) => {
    const at = await aired(season, episode);
    for (const [who, ms, text, more = {}] of lines) {
      const id = await sayOnNight(pool, { seasonId: season, episode, ms: t(ms), userId: w.users[who], couchId: w.couchId, text });
      await q("UPDATE chat_messages SET created_at = $2::timestamptz + make_interval(secs => at_ms / 1000.0) WHERE id = $1", [id, at]);
      ids.set(text, id);
      if (more.answers) await q("UPDATE chat_messages SET answers = $2 WHERE id = $1", [id, ids.get(more.answers)]);
      for (const [emoji, by] of Object.entries(more.emoji ?? {})) for (const b of by) await q("INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)", [id, w.users[b], emoji]);
    }
  };
  const loose = async (who, ago, text, { on, hold, gif, sport } = {}, from = null) => {
    const season = { survivor: w.seasonId, traitors: w.traitorsSeasonId }[on ?? hold] ?? null;
    const [{ id }] = await q(
      `INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, gif, episode, said_in, created_at, sports_league, sports_event, sports_event_at, sports_event_name)
       VALUES ($1, $2, $3, $4, 'message', $5, $6, $7, $8, COALESCE($14::timestamptz, now()) - $9::interval, $10, $11, $12, $13) RETURNING id`,
      [w.couchId, sport ? null : season, w.users[who], cap(who), gif ? "GIF" : text, gif ? JSON.stringify(gif) : null, sport ? null : season ? { survivor: EP, traitors: 4 }[on ?? hold] : 0, on || sport ? "show" : "couch", ago,
        sport ? LEAGUE : null, sport?.event ?? null, sport?.event ? new Date(Date.now() - 5 * 36e5) : null, sport?.event ? "Patriots at Chiefs" : null, from]
    );
    ids.set(text, id);
    return id;
  };
  await onNight(w.seasonId, EP - 1, TEN);
  await onNight(w.traitorsSeasonId, 3, TRAITORS.slice(0, 2));
  await onNight(w.traitorsSeasonId, 4, TRAITORS.slice(2));
  if (name !== "busy") for (const [who, ago, text, more] of SINCE) await loose(who, ago, text, arg("as", "") === "before" ? { on: more.on ?? more.hold ?? "survivor" } : more, at11);
  if (name === "waits") await loose("alex", "20 minutes", "Who's bringing snacks tonight?", { hold: "survivor" });
  if (name === "sport") {
    for (const who of ["alex", "riley"]) {
      await q("INSERT INTO league_follows (user_id, league) VALUES ($1, $2) ON CONFLICT DO NOTHING", [w.users[who], LEAGUE]);
      await q("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false", [w.users[who]]);
    }
    const game = { sport: { event: GAME } };
    await loose("riley", "290 minutes", "They came to run the ball today", game);
    await loose("alex", "280 minutes", "I have to leave at halftime so be good", game);
    const held = await loose("riley", "200 minutes", "That was a hold. That was a HOLD", game);
    const heard = await loose("alex", "199 minutes", "I heard you from my house", game);
    await q("UPDATE chat_messages SET answers = $2 WHERE id = $1", [heard, held]);
    await loose("riley", "30 minutes", "Whose turn is it to pick Sunday's early game", { sport: {} });
  }
  if (name === "long") {
    await q("UPDATE \"user\" SET name = 'Bartholomew' WHERE id = $1", [w.users.jordan]);
    for (let i = 0; i < 130; i++) await loose(["riley", "alex", "jordan"][i % 3], `${900 - i} hours`, `Something said a while ago, number ${i + 1}`, { on: i % 2 ? "survivor" : "traitors" });
    await loose("jordan", "20 hours", "I have watched that last vote four times now and I still do not understand why nobody said a single word to him before they walked out, not one of them, not even Carter, who gave him the thing in the first place", { on: "survivor" });
    await loose("riley", "19 hours", "One", { on: "traitors" });
    await loose("riley", "1139 minutes", "Two", { on: "traitors" });
    await loose("riley", "1138 minutes", "Three", { on: "traitors" });
    await loose("riley", "3 hours", "", { on: "survivor", gif: night.GIFS.yippee });
    await loose("alex", "2 hours", "", { gif: night.GIFS.fall });
  } else await q("UPDATE \"user\" SET name = 'Jordan' WHERE id = $1", [w.users.jordan]);
  return ids;
}

const downQuiet = (pool) => pool.query("DELETE FROM shows WHERE slug = $1", [QUIET]);
async function down(pool) {
  await downQuiet(pool);
  await nf.down(pool);
}

/** Somebody's browser, with what an arrival or a tour would put in the way left out. */
async function browse(who, width = 390, height = 844) {
  const { open } = require("./browser");
  return open({ user: `zt_nd_${who}`, pass: nf.PASSWORD, width, height, motion: "off" });
}
const BASE = process.env.BASE || "http://localhost:3000";

async function shots(pool, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const w = await found(pool);
  const as = arg("as", "after");
  const only = arg("only", "few,waits,none,busy,quiet,sport,long").split(",");
  const show = (id) => `/show/${id}/chat`;
  // [case, who, page, the picture's name, its width]
  const LIST = [
    ["few", "alex", "/chat", "all"],
    ["few", "alex", show(w.seasonId), "show"],
    ["few", "alex", show(w.quietSeasonId), "empty"],
    ["few", "sam", "/chat", "behind"],
    ["few", "casey", "/chat", "one-show"],
    ["few", "sam", show(w.seasonId), "show-behind"],
    ["few", "alex", "/home", "home"],
    ["few", "alex", "/chat", "all-320", 320, 640],
    ["few", "alex", show(w.seasonId), "show-320", 320, 640],
    ["waits", "alex", "/chat", "sent"],
    ["waits", "alex", "/chat", "sent-320", 320, 640],
    ["none", "casey", "/chat", "no-shows"],
    ["busy", "alex", "/chat", "all"],
    ["busy", "alex", show(w.seasonId), "show"],
    ["quiet", "alex", "/chat", "all"],
    ["quiet", "alex", show(w.seasonId), "show"],
    ["sport", "alex", "/chat", "all"],
    ["long", "alex", "/chat", "all"],
    ["long", "alex", "/chat", "all-320", 320, 640],
    ["long", "alex", "/home", "home-320", 320, 640],
  ].filter(([c, , page]) => only.includes(c) && (as !== "before" || page !== "/chat"));
  let had = null;
  let b = null;
  for (const [name, who, page, shot, width = 390, height = 844] of LIST) {
    if (had?.name !== name) await say(pool, w, name);
    let fresh = false;
    if (!b || had.who !== who || had.width !== width) {
      await b?.close();
      b = await browse(who, width, height);
      fresh = true;
    }
    had = { name, who, width };
    const p = b.page;
    // GIFs are on, as they are live (no key here to ask with, and none's asked for).
    if (fresh)
      await p.route(/\/api\/(couches|seasons)\/[^/]+\/chat(\?|$)/, async (r) => {
        if (r.request().method() !== "GET") return r.continue();
        const got = await r.fetch();
        const body = await got.json().catch(() => null);
        return body?.you ? r.fulfill({ response: got, json: { ...body, gifs: true } }) : r.fulfill({ response: got });
      });
    await p.goto(`${BASE}${page}`, { waitUntil: "load" });
    await p.locator(page === "/home" ? "[data-door-chat], [data-top-start]" : as === "before" ? "[data-chat]" : "[data-one-chat] [data-chat-all]").first().waitFor({ timeout: 45_000 });
    if (page !== "/home" && as !== "before") await p.locator("[data-chat-loading]").waitFor({ state: "detached", timeout: 45_000 }).catch(() => {});
    await p.waitForTimeout(page === "/home" ? 3500 : 2000);
    const file = `${as}-${name}-${shot}`;
    await p.screenshot({ path: path.join(dir, `${file}.png`) });
    // With something in the box, where it asks.
    if (page === "/chat" && name === "few" && who === "alex") {
      await p.locator("[data-composer] textarea").fill("Who's bringing snacks tonight?");
      await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(dir, `${file}-typing.png`) });
      await p.locator("[data-composer] textarea").fill("");
      await p.waitForTimeout(300);
    }
    if (page !== "/home") await p.screenshot({ path: path.join(dir, `${file}-whole.png`), fullPage: true });
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log(`${file}: ${wide}px wider than the phone`);
    if (b.errors.length) console.log(`${file}: page errors`, b.errors.splice(0).slice(0, 4));
  }
  await b?.close();
}

/** Chat with its read slow to come: what stands there meanwhile. */
async function slow(pool, dir) {
  fs.mkdirSync(dir, { recursive: true });
  await say(pool, await found(pool), "few");
  const ms = Number(arg("held", "11")) * 1000;
  const b = await browse("alex");
  await b.page.route(/\/api\/couches\/[^/]+\/chat/, async (r) => {
    await new Promise((done) => setTimeout(done, ms));
    await r.continue().catch(() => {});
  });
  await b.page.goto(`${BASE}/chat`, { waitUntil: "commit" });
  const t0 = Date.now();
  for (const s of [1, 4, 10]) {
    await b.page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
    await b.page.screenshot({ path: path.join(dir, `slow-${s}.png`) });
  }
  await b.page.locator("[data-night]").first().waitFor({ timeout: 60_000 });
  await b.page.waitForTimeout(1200);
  await b.page.screenshot({ path: path.join(dir, "slow-in.png") });
  await b.close();
}

module.exports = { up, say, found, down, browse, EP, LEAGUE, GAME };

if (require.main === module)
  (async () => {
    const DB = process.env.AUTH_DATABASE_URL || "";
    if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
    const pool = new Pool({ connectionString: DB });
    try {
      if (args[0] === "up") {
        const w = await up(pool);
        await say(pool, w, arg("case", "few"));
        console.log(`up: /chat and /show/${w.seasonId}/chat, as zt_nd_alex (password ${nf.PASSWORD})`);
      } else if (args[0] === "say") await say(pool, await found(pool), arg("case", "few"));
      else if (args[0] === "shots") await shots(pool, args[1]);
      else if (args[0] === "slow") await slow(pool, args[1]);
      else if (args[0] === "down") await down(pool);
      else throw new Error("up, say, shots, slow or down: see the top of this file");
    } finally {
      await pool.end();
    }
    process.exit(0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
