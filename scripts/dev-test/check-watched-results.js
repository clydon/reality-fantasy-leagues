// Dev-only check: every aired episode of a show somebody watches or plays has its results looked up by our bot, by itself
// (src/lib/server/watched-results.ts, docs/HOSTING.md "What uses each limit"), through the bot's own clock: the real route
// (/api/cron/bot-research) called in this process, as the bot's machine calls it, with a stand-in for the bot (fake-bot.js). What's due and
// when is tests/watched-results.test.js's; this is what it's read from, and what each answer does.
//   zt-wr-boat   ann watches it, on Episode 3; nobody plays. 1 is in. 2: asked for by ann just now. 3: an answer from the night it aired
//                that said "unknown" of everyone, filed as nobody leaving (Below Deck 13's Episode 6). 4: a real "nobody left", two days
//                ago. 5: asked for two days ago, not found twice. 6: only who went home. 7: aired five hours ago
//   zt-wr-pace   ben plays it at his own pace, on Episode 3: no results for 5, a hole he hasn't come to
//   zt-wr-past   ben plays it too, on 6: a hole at 4, behind him; and 7, which only his game has results for (its Commissioner's own)
//   zt-wr-plan   ann watches it, its own schedule still means to ask about its newest episode
//   zt-wr-old    watched only by someone not seen for twenty days; zt-wr-left, unfollowed; zt-wr-bare, no rulebook and no cast;
//                zt-wr-ball, a sport
//   1. What's due, in its order; the bot's told to come now.
//   2. A write-up goes first, then ann's ask, then each of these, one a call, answered as `job` so they go back to back.
//   3. While one's being looked up the season says so (resultsResearch). 3's old "nobody left" goes, and its results come in.
//   4. 4 is still nobody: filed beside the first, which still counts, and it's not asked again.
//   5. Ben's game gets Episode 5 and nothing else of it moves; he isn't told (he hasn't come to it); then he can reveal 4 and 5.
//   6. 6 comes back "unknown" of everyone each time: nothing's filed, and it's asked again after 6 hours, a day and three days, then left.
//      5 isn't found either: ann's own ask was its first look-up, so its next is a day on; found then, her ask says so, without a word more.
//   7. 7 is asked twelve hours after it ends.
//   8. The desk's Inbox: 6 couldn't be found, and 4 of zt-wr-past is the desk's; never asked about, nor 7, which isn't missing.
//   9. Ann not seen for two weeks: nothing due. Every `next` along the way is now or later, and never now with nothing to ask.
//
//   node scripts/dev-test/check-watched-results.js [--keep]
//   node scripts/dev-test/check-watched-results.js down
//
// Needs a local database with nothing else for the bot's clock to do (an empty one: node db/migrate.js), and CRON_SECRET. It stops before
// asking anything when something that isn't its own is due. Never the real bot: nothing outside this machine can be reached from here.
// Hours pass by moving its own rows back. zt-wr- and zt_wr_ rows only. Prints PASS/FAIL; exit 1 on a failure.
process.env.NODE_ENV = "development"; // the stand-in bot's header, as `next dev` reads it (ask-bot.ts botFor)
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const path = require("path");
const fakeBot = require("./fake-bot");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-watched-results runs against a local database only");
if (!process.env.CRON_SECRET) throw new Error("CRON_SECRET isn't in .env.local");
const keep = process.argv.includes("--keep");
const onlyDown = process.argv.includes("down");
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => (/^(127\.0\.0\.1|localhost)$/.test(new URL(typeof u === "string" ? u : u.url).hostname) ? realFetch(u, o) : Promise.reject(new Error("nothing outside this machine")));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));

const HOUR = 3600_000;
const CAST = ["Ada Moat", "Bea Tower", "Cal Keep", "Dot Gate", "Eli Hall", "Fay Spire", "Gus Weir", "Hal Ford", "Ivy Glen", "Jo Marsh"];
const SLUG = (k) => `zt-wr-${k}`;
const U = (k) => `zt_wr_${k}`;
/** Who goes in each episode, where someone does. */
const OUT = { 1: CAST[0], 2: CAST[1], 3: CAST[2], 5: CAST[4], 6: CAST[5], 7: CAST[6], 8: CAST[7] };

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}
/** The app's own lines, kept off the check's (they're long). */
const quietly = async (fn) => {
  const { log, warn } = console;
  console.log = console.warn = () => {};
  try {
    return await fn();
  } finally {
    Object.assign(console, { log, warn });
  }
};

async function down(pool) {
  const ids = (await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_wr\\_%'`)).rows.map((r) => r.id);
  await pool.query("DELETE FROM admin_changes WHERE user_id = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM ai_usage WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE 'zt-wr-%')");
  await pool.query("DELETE FROM leagues WHERE settings->>'showId' LIKE 'zt-wr-%'");
  await pool.query("DELETE FROM couches WHERE name = 'ZT WR Couch'");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-wr-%'"); // its seasons, cast, results, asks and runs go with it
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_wr\\_%'`);
}

async function up(pool) {
  await down(pool);
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const now = Date.now();
  const users = {};
  for (const [k, seen] of [["ann", 1], ["ben", 0], ["old", 20]]) {
    users[k] = { id: `zt-wr-${k}-${crypto.randomUUID().slice(0, 8)}`, name: U(k), username: U(k), role: null };
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, true, now() - interval '60 days', now())`, [
      users[k].id,
      U(k),
      `${U(k)}@example.invalid`,
    ]);
    await pool.query("INSERT INTO user_days (user_id, day) VALUES ($1, (now() AT TIME ZONE 'America/New_York')::date - $2::int)", [users[k].id, seen]);
  }
  const couch = (await one("INSERT INTO couches (name, created_by) VALUES ('ZT WR Couch', $1) RETURNING id", [users.ben.id])).id;
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, users.ben.id]);
  const { ensureSeasonRulebook } = require("../../db/rulebooks.js");
  const seasons = {};
  /** A season of `aired` weekly episodes, an hour each, the last `ago` hours ago, everything but its results in. */
  const season = async (k, { aired = 8, ago = 80 * 24, kind = "competition", ready = true, status = "completed", recaps = true } = {}) => {
    const show = (await one("INSERT INTO shows (slug, name, kind, created_by, set_up_at, format, castaway_term) VALUES ($1, $2, $3, $4, now(), 'survivor', 'Castaway') RETURNING id", [SLUG(k), `ZT WR ${k}`, kind, users.ann.id])).id;
    const first = new Date(now - ago * HOUR - (aired - 1) * 7 * 24 * HOUR);
    const id = (await one(
      `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, release, episode_count) VALUES ($1, 1, $2, ($3::timestamptz AT TIME ZONE 'America/New_York')::date, '20:00', 'America/New_York', 'weekly', $4) RETURNING id`,
      [show, status, first, aired]
    )).id;
    for (let n = 1; n <= aired; n++)
      await pool.query("INSERT INTO season_episodes (season_id, number, air_at, runtime_min, summary) VALUES ($1, $2, $3, 60, $4)", [id, n, new Date(first.getTime() + (n - 1) * 7 * 24 * HOUR), recaps ? `What happened in Episode ${n}.` : null]);
    if (ready) {
      for (const [i, name] of CAST.entries())
        await pool.query("INSERT INTO season_cast (season_id, name, goes_by, tribe_name, sort_order, created_at) VALUES ($1, $2, $3, $4, $5, now() - interval '9 days')", [id, name, name.split(" ")[0], i % 2 ? "Reef" : "Shore", i]);
      await pool.query("UPDATE show_seasons SET cast_approved_at = now() - interval '9 days', cast_approved_by = $2 WHERE id = $1", [id, users.ann.id]);
      await ensureSeasonRulebook(pool, id);
    }
    seasons[k] = id;
    return id;
  };
  await season("boat", { aired: 7, ago: 5 });
  await season("pace", { aired: 8, ago: 90 * 24 });
  await season("past", { aired: 8, ago: 100 * 24 });
  await season("plan", { aired: 4, ago: 4, status: "airing" });
  await season("old");
  await season("left");
  await season("bare", { ready: false });
  await season("ball", { kind: "sport" });
  const follow = (k, who, seen, on = true) => pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3", [users[who].id, seasons[k], seen, on]);
  await follow("boat", "ann", 3);
  for (const k of ["plan", "bare", "ball"]) await follow(k, "ann", 1);
  await follow("left", "ann", 1, false);
  await follow("old", "old", 1);
  // The newest of zt-wr-plan aired four hours ago: its own schedule asks for everything twelve hours after it ends.
  await pool.query(`UPDATE show_seasons SET episode_count = 10, bot_research_on = true, bot_research_since = now() - interval '6 hours', bot_research_schedule = '[{"kind":"full","after":720,"on":true}]' WHERE id = $1`, [seasons.plan]);
  return { users, couch, seasons, follow };
}

/** The full research's answer from its own skeleton. `how`: "found" (whoever goes in it, and somebody finds something), "nobody" (no to
 *  everything), "blank" (it couldn't tell anything). */
function answer(prompt, how) {
  const at = prompt.indexOf("Start from this skeleton");
  const a = JSON.parse(prompt.slice(prompt.indexOf("{", at), prompt.lastIndexOf("}") + 1));
  const n = Number((prompt.match(/[Ee]pisode (\d+)/) || [])[1]);
  if (how !== "blank") for (const c of a.castaways) for (const k of Object.keys(c)) if (c[k] === "unknown") c[k] = "no";
  for (const c of a.castaways) Object.assign(c, { sources: ["https://example.invalid/recap"], confidence: how === "blank" ? "low" : "high" });
  a.summary = how === "blank" ? "Only previews so far." : `Episode ${n}.`;
  if (how === "found") {
    const gone = a.castaways.find((c) => c.name === OUT[n]);
    if (gone) Object.assign(gone, { leftTheGame: "yes", exitMethod: "Voted Out", attendedTribal: "yes" });
    Object.assign(a.castaways.find((c) => c !== gone), { wonIndividualImmunity: "yes" });
  }
  return "```json\n" + JSON.stringify(a) + "\n```";
}

(async () => {
  const { pool } = lib("lib/server/db.ts");
  if (onlyDown) {
    await down(pool);
    await pool.end();
    return console.log("down: zt-wr- shows and zt_wr_ people removed");
  }
  const listings = (await pool.query("SELECT value FROM app_settings WHERE key = 'listings'")).rows[0]?.value ?? null;
  const bot = await fakeBot.start({ answer: () => "{}" });
  try {
    const { users, couch, seasons, follow } = await quietly(() => up(pool));
    const key = (seasonId, n) => `${Object.keys(seasons).find((k) => seasons[k] === seasonId) ?? `somebody else's ${seasonId}`} ${n}`;
    // The daily read of TV listings isn't this check's: done for today.
    const { RUN_V, easternDay } = { RUN_V: 99, easternDay: (await pool.query("SELECT to_char(now() AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') AS d")).rows[0].d };
    await pool.query("INSERT INTO app_settings (key, value) VALUES ('listings', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ day: easternDay, v: RUN_V, ok: true, done: true, updatedAt: new Date().toISOString() })]);

    // ---------- the results already in ----------
    const C = lib("lib/server/community-results.ts");
    const R = require("../../db/episode-research.js");
    const { factsOfRun } = lib("lib/server/bot-results.ts");
    const { rows: airs } = await pool.query("SELECT season_id::text AS s, number AS n, air_at AS at FROM season_episodes WHERE season_id = ANY($1::uuid[])", [Object.values(seasons)]);
    const endOf = (k, n) => airs.find((a) => a.s === seasons[k] && a.n === n).at.getTime() + HOUR;
    /** An answer as our bot's was filed, `at` a time of its own; `facts`: in place of what it says (before 2026-12-22's fix). */
    const file = async (k, n, how, { at = endOf(k, n) + 14 * HOUR, facts = null, source = "autopilot", only = null } = {}) => {
      const { prompt } = await R.buildPasteImportPrompt(pool, SLUG(k), 1, n, { structured: true });
      const run = await R.researchFromPaste(pool, SLUG(k), 1, n, answer(prompt, how), { structured: true, dry: true, via: "bot", checkEpisode: true });
      const said = (facts ?? (await factsOfRun(seasons[k], run))).filter((f) => !only || only.includes(f.kind));
      const sent = await C.sendResults({ seasonId: seasons[k], episode: n, source, userId: null, couchId: null, covers: { people: run.castNames, kinds: only }, facts: said, payload: only ? undefined : run.submitted, provenance: {} }, { kind: "results.full", text: () => "" });
      await pool.query("UPDATE episode_research SET researched_at = $2 WHERE id = $1", [sent.researchId, new Date(at)]);
      return sent.researchId;
    };
    const ran = (k, n, slot, at, ok) => pool.query("INSERT INTO bot_research_runs (season_id, episode_number, slot, kind, started_at, finished_at, ok) VALUES ($1, $2, $3, 'full', $4, $4, $5)", [seasons[k], n, slot, new Date(at), ok]);
    const now0 = Date.now();
    let blankId, nobodyId;
    await quietly(async () => {
      await file("boat", 1, "found");
      blankId = await file("boat", 3, "blank", { at: endOf("boat", 3) + HOUR / 2, facts: [{ kind: "noexit", castawayName: "", confidence: "high" }] });
      await ran("boat", 3, "asked", endOf("boat", 3) + HOUR / 2, true);
      nobodyId = await file("boat", 4, "nobody", { at: now0 - 48 * HOUR });
      await ran("boat", 4, "asked", now0 - 48 * HOUR, true);
      await pool.query("INSERT INTO research_asks (season_id, episode_number, asked_by, asked_at, done_at, ok, message) VALUES ($1, 5, $2, $3, $4, false, 'not found')", [seasons.boat, users.ann.id, new Date(now0 - 48 * HOUR), new Date(now0 - 47.9 * HOUR)]);
      for (const m of [0, 3]) await ran("boat", 5, "asked", now0 - 48 * HOUR + m * 60_000, false);
      await file("boat", 6, "found", { source: "quick", only: ["elimination"] });
      for (const n of [1, 2, 3, 4, 6, 7, 8]) await file("pace", n, "found");
      for (const n of [1, 2, 3, 5, 6, 8]) await file("past", n, "found");
      for (const n of [1, 2, 3]) await file("plan", n, "found");
    });
    // Ben's games: a Survival Pool each, at his own pace from the top.
    const { startGame } = lib("lib/server/start-game.ts");
    const games = {};
    for (const k of ["pace", "past"]) games[k] = (await quietly(() => startGame(users.ben, seasons[k], couch, { game: "survivalPool", tell: false, from: 1 }, new Date(), null, bot.url))).leagueId;
    const E = lib("lib/server/season-episodes.ts");
    const S = require("../../src/lib/game/state-logic.js");
    const stateOf = async (k) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [games[k]])).rows[0].state;
    const pickFor = async (k, n) => {
      await lib("lib/server/db.ts").withLeagueLock(games[k], (st) => {
        const ep = st.episodes.find((e) => e.number === n);
        const out = new Set(st.episodes.filter((e) => e.number < n).flatMap((e) => (e.eliminations || []).map((x) => x.castawayId)));
        const taken = new Set(st.episodes.flatMap((e) => (e.picks || []).filter((p) => p.playerId === st.players[0].id).map((p) => p.castawayId)));
        const who = st.castaways.find((c) => !out.has(c.id) && !taken.has(c.id) && c.name !== OUT[n]);
        S.setPickEmPick(st, ep.id, st.players[0].id, who.id);
      });
    };
    const reveal = (k, n) => quietly(() => E.catchUpRevealMany(users.ben, seasons[k], couch, [games[k]], n)).then((r) => ({ ok: r.reveals.length === 1, why: r.failed[0]?.error }), (e) => ({ ok: false, why: e.message }));
    for (const n of [1, 2, 3]) {
      await pickFor("pace", n).catch((e) => check(false, `ben's pick for ${n}`, e.message));
      const r = await reveal("pace", n);
      if (!r.ok) check(false, `ben reveals Episode ${n} of his game`, r.why);
    }
    // Episode 7 is in his other game alone, from before results were shared.
    const { withLeagueLock } = lib("lib/server/db.ts");
    await withLeagueLock(games.past, (st) => {
      S.ensureEpisodeNumber(st, 7, false);
      S.addElimination(st, st.episodes.find((e) => e.number === 7).id, st.castaways.find((c) => c.name === OUT[7]).id, "Voted Out");
    });
    // Past its hole: before 2026-12-15 a reveal went over one; he's on 6 there.
    await pool.query("UPDATE league_memberships SET results_seen_through = 6 WHERE league_id = $1", [games.past]);
    await follow("past", "ben", 6);

    // ---------- the clock, called as the bot's machine calls it ----------
    const { GET, POST } = lib("app/api/cron/bot-research/route.ts");
    const headers = { authorization: `Bearer ${process.env.CRON_SECRET}`, "x-gys-bot": bot.url };
    const call = async (method) => {
      const r = await quietly(async () => (method === "POST" ? POST : GET)(new Request("http://localhost/api/cron/bot-research", { method, headers }), { params: Promise.resolve({}) }));
      const body = await r.json();
      if (r.status !== 200) throw new Error(`the clock: ${r.status} ${JSON.stringify(body)}`);
      while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
      return body;
    };
    const nexts = [];
    const tick = async () => {
      const before = await call("GET");
      const others = [...before.due.filter((d) => !d.season.startsWith("zt-wr-")), ...before.lookUps.filter((l) => !Object.values(seasons).includes(l.seasonId))];
      if (others.length) throw new Error(`something else is due in this database, and the clock would ask about it: ${JSON.stringify(others)}`);
      const t0 = Date.now();
      const r = await call("POST");
      const next = r.next && Date.parse(r.next);
      const asked = !!(r.job || r.recaps || r.names || r.fix || r.fill || r.catchup?.length);
      nexts.push({ past: next !== null && next < t0, idle: !asked && next !== null && next <= Date.now() });
      return { ...r, what: r.job ? `${key(r.job.seasonId, r.job.episode)} ${r.job.slot} ${r.ok ? "in" : "not found"}` : r.recaps ? `write-ups ${key(r.recaps.season, "")}`.trim() : null };
    };
    /** `h` hours go by, for every row this check has. */
    const later = async (h) => {
      const mine = [Object.values(seasons), `${h} hours`];
      await pool.query("UPDATE bot_research_runs SET started_at = started_at - $2::interval, finished_at = finished_at - $2::interval WHERE season_id = ANY($1::uuid[])", mine);
      await pool.query("UPDATE research_asks SET asked_at = asked_at - $2::interval, done_at = done_at - $2::interval WHERE season_id = ANY($1::uuid[])", mine);
      await pool.query("UPDATE season_episodes SET air_at = air_at - $2::interval WHERE season_id = ANY($1::uuid[])", mine);
      await pool.query("UPDATE episode_research er SET researched_at = researched_at - $2::interval, withdrawn_at = withdrawn_at - $2::interval FROM show_seasons ss WHERE ss.show_id = er.show_id AND ss.season_number = er.season_number AND ss.id = ANY($1::uuid[])", mine);
      await pool.query("UPDATE show_seasons SET bot_research_since = bot_research_since - $2::interval WHERE id = ANY($1::uuid[])", mine);
    };
    const { rows: waiting } = await pool.query("SELECT number FROM season_episodes WHERE season_id = $1 AND number = 7", [seasons.boat]);
    if (!waiting.length) throw new Error("the fixture's Episode 7 is missing");
    // Its newest episode has no write-up yet: that's asked before any results are.
    await pool.query("UPDATE season_episodes SET summary = NULL WHERE season_id = $1 AND number = 7", [seasons.boat]);
    const { resultsResearch, episodeAsked } = lib("lib/server/research-asks.ts");
    const { inbox } = lib("lib/server/desk-inbox.ts");

    // How each question is answered, by season and episode; `during` runs while it's being asked.
    const how = {};
    let during = null;
    bot.answer = async (prompt, kind) => {
      if (/Search the web for what happened in each/.test(prompt)) return JSON.stringify({ episodes: [...prompt.matchAll(/^- Episode (\d+)/gm)].map((m) => ({ number: Number(m[1]), summary: `What happened in Episode ${m[1]}.` })) });
      if (kind !== "full") throw new Error(`no answer for a ${kind} question`);
      const show = (prompt.match(/ZT WR (\w+)/) || [])[1];
      const n = Number((prompt.match(/[Ee]pisode (\d+)/) || [])[1]);
      if (during) await during(show, n);
      const say = how[`${show} ${n}`] ?? "found";
      if (say === "fails") throw new Error("the stand-in can't find it");
      return answer(prompt, say);
    };

    const asked0 = Date.now();
    let g = await call("GET");
    const first = g.lookUps.map((l) => key(l.seasonId, l.episode));
    // Ann on 3 has 2 and 3 blank; the two after where somebody is, by when they aired (ben's 5, then ann's 4 and 5); then the rest.
    check(first.join(", ") === "boat 2, boat 3, pace 5, boat 4, boat 5, boat 6", "what's due, in its order; none of the ones that shouldn't be", first.join(", "));
    check(g.next && Date.parse(g.next) >= asked0 && Date.parse(g.next) <= Date.now(), "and the bot's told to come now", g.next);

    // ---------- a write-up, then a person's ask, then these ----------
    await pool.query("INSERT INTO research_asks (season_id, episode_number, asked_by) VALUES ($1, 2, $2)", [seasons.boat, users.ann.id]);
    g = await call("GET");
    check(!g.lookUps.some((l) => key(l.seasonId, l.episode) === "boat 2") && g.due.some((d) => d.slot === "asked" && d.episode === 2), "ann asks for Episode 2 herself: hers to have, not the clock's own too");
    let r = await tick();
    check(r.what === "boat 2 asked in", "a person's ask first", r.what);
    r = await tick();
    check(/^write-ups boat/.test(r.what ?? "") && !r.job, "then the write-ups", r.what);

    // ---------- its own, one a call ----------
    how["boat 4"] = "nobody";
    how["boat 5"] = "fails";
    how["boat 6"] = "blank";
    const said = [];
    during = async (show, n) => {
      const now = await resultsResearch(seasons[show]);
      said.push(`${show} ${n}: ${now ? `${now.now?.episode} ${await episodeAsked(seasons[show], n)}` : "played"}`);
    };
    const results = async (k, n) => (await pool.query("SELECT kind, castaway_name AS who, status FROM season_decisions WHERE season_id = $1 AND episode_number = $2 ORDER BY kind, castaway_name", [seasons[k], n])).rows;
    const standing = async (k, n) => (await pool.query("SELECT er.id::text AS id, er.withdrawn_at IS NOT NULL AS gone FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number WHERE ss.id = $1 AND er.episode_number = $2 AND er.source <> 'combined' ORDER BY er.researched_at", [seasons[k], n])).rows;
    check((await results("boat", 3)).some((d) => d.kind === "noexit" && d.status === "accepted"), "Episode 3 says nobody left, from an answer that couldn't tell");
    r = await tick();
    check(r.what === "boat 3 watched in" && r.next && Date.parse(r.next) <= Date.now(), "Episode 3, as `job`, and the next one's due: asked back to back", `${r.what} ${r.next}`);
    const three = await results("boat", 3);
    check(three.some((d) => d.kind === "elimination" && d.who === OUT[3] && d.status === "accepted") && !three.some((d) => d.kind === "noexit" && d.status !== "rejected"), "its old \"nobody left\" is gone, and who left is in", three);
    check((await standing("boat", 3)).find((a) => a.id === blankId)?.gone === true, "the answer that couldn't tell no longer counts");

    // ---------- the hole ahead of ben ----------
    const whole = await stateOf("pace");
    const shape = (st) => Object.fromEntries(st.episodes.map((e) => [e.number, JSON.stringify([e.eliminations, e.scoringEvents, e.noElimination ?? null, e.picks])]));
    const seenBy = (st) => JSON.stringify(S.computeScores(S.SpoilerLogic.viewThrough ? S.SpoilerLogic.viewThrough(st, 3) : st).map((x) => [x.playerId, x.total]));
    check((await reveal("pace", 5)).ok === false, "ben can't reveal 5 yet");
    r = await tick();
    check(r.what === "pace 5 watched in", "then ben's hole, ahead of him", r.what);
    const filled = await stateOf("pace");
    const [was, is] = [shape(whole), shape(filled)];
    const moved = Object.keys(is).filter((n) => is[n] !== was[n]);
    check(moved.join() === "5", "only Episode 5 of his game changed", moved.join());
    check(seenBy(whole) === seenBy(filled), "his table at Episode 3 is what it was");
    const told = await pool.query("SELECT title, body FROM notifications WHERE user_id = $1 AND season_id = $2 AND type ILIKE '%result%'", [users.ben.id, seasons.pace]);
    check(told.rows.length === 0, "and he isn't told: he hasn't come to it", told.rows);

    // ---------- nobody left, twice ----------
    r = await tick();
    check(r.what === "boat 4 watched in", "Episode 4 once more", r.what);
    const four = await standing("boat", 4);
    check(four.length === 2 && four.every((a) => !a.gone) && four[0].id === nobodyId, "filed beside the first, which still counts", four);
    check((await results("boat", 4)).every((d) => d.kind === "noexit" && d.status === "accepted"), "nobody left, both times", await results("boat", 4));

    // ---------- not found ----------
    r = await tick();
    check(r.what === "boat 5 watched not found", "Episode 5: the bot couldn't", r.what);
    const quick = await results("boat", 6);
    r = await tick();
    check(r.what === "boat 6 watched not found" && /couldn't tell/.test(r.message), "Episode 6: \"unknown\" of everyone is not found", `${r.what} ${r.message}`);
    check((await standing("boat", 6)).length === 1 && JSON.stringify(await results("boat", 6)) === JSON.stringify(quick), "and nothing's filed: who went home stands", await results("boat", 6));
    check(said.join(" | ") === "boat 3: 3 asking | pace 5: played | boat 4: 4 asking | boat 5: 5 asking | boat 6: 6 asking", "while each is looked up, the season says so (a played one's page has nothing to say of it)", said.join(" | "));
    during = null;
    r = await tick();
    const in6 = (Date.parse(r.next) - Date.now()) / HOUR;
    check(r.what === null && in6 > 5.9 && in6 < 6.05, "nothing more now: back in six hours", `${r.what} ${in6}`);

    // ---------- six hours on, a day, three days ----------
    how["boat 5"] = "found";
    await later(6.1);
    r = await tick();
    check(r.what === "boat 6 watched not found", "six hours on, Episode 6 again: still nothing", r.what);
    check((await episodeAsked(seasons.boat, 5)) === "failed", "ann's page says Episode 5 wasn't found");
    r = await tick();
    const in8 = (Date.parse(r.next) - Date.now()) / HOUR;
    check(r.what === null && in8 > 1.8 && in8 < 2, "back for Episode 7, twelve hours after it ends", `${r.what} ${in8}`);
    await later(2);
    r = await tick();
    check(r.what === "boat 7 watched in", "Episode 7, the morning after", r.what);
    // The schedule of zt-wr-plan came due an hour later, and it's that schedule that asks.
    await later(1.1);
    r = await tick();
    check(/^plan 4 full@720 /.test(r.what ?? ""), "zt-wr-plan's newest is its own schedule's", r.what);
    await later(21);
    r = await tick();
    check(r.what === "boat 5 watched in", "a day on, Episode 5 is found", r.what);
    const ask = (await pool.query("SELECT ok, found, done_at IS NOT NULL AS done FROM research_asks WHERE season_id = $1 AND episode_number = 5", [seasons.boat])).rows[0];
    check(ask.ok === true && ask.done && ask.found > 0 && (await episodeAsked(seasons.boat, 5)) === "done", "and ann's ask for it says it's in", ask);
    check((await pool.query("SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'researchDone' AND body ILIKE '%Episode 5%'", [users.ann.id])).rows[0].n === 0, "without another word to her");
    r = await tick();
    check(r.what === "boat 6 watched not found", "Episode 6 isn't", r.what);
    r = await tick();
    check(r.what === null, "and no more that day", r.what);
    await later(72.1);
    r = await tick();
    check(r.what === "boat 6 watched not found", "and three days on, the last", r.what);
    r = await tick();
    check(r.what === null && !(await call("GET")).lookUps.length, "then it's left", r.what);

    // ---------- the desk's ----------
    const items = (await quietly(() => inbox())).items.filter((i) => /ZT WR/.test(i.title));
    const line = (i) => `${i.title} | ${i.line}`;
    check(items.some((i) => /ZT WR boat 1: our bot couldn't find Episode 6$/.test(i.title) && i.href === `/desk/season/${seasons.boat}/e/6`), "the Inbox: what it couldn't find", items.map(line));
    check(items.some((i) => /ZT WR past 1: Episode 4 has no results$/.test(i.title) && /Its games are past it/.test(i.line)), "and what's behind its games, never asked about", items.map(line));
    check(!bot.asked.some((a) => /ZT WR (past|old|left|bare|ball)/.test(a.prompt)), "nobody's asked about a show that shouldn't be");

    // ---------- ben gets to it ----------
    for (const n of [4, 5]) {
      await pickFor("pace", n).catch((e) => check(false, `ben's pick for ${n}`, e.message));
      const x = await reveal("pace", n);
      check(x.ok, `ben reveals Episode ${n}`, x.why);
    }

    // ---------- nobody seen lately ----------
    await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 7", [seasons.boat]);
    await pool.query("DELETE FROM episode_research er USING show_seasons ss WHERE ss.id = $1 AND er.show_id = ss.show_id AND er.episode_number = 7", [seasons.boat]);
    await pool.query("DELETE FROM bot_research_runs WHERE season_id = $1 AND episode_number = 7", [seasons.boat]);
    g = await call("GET");
    check(g.lookUps.map((l) => key(l.seasonId, l.episode)).join() === "boat 7", "Episode 7 cleared: due again", g.lookUps);
    await pool.query("UPDATE user_days SET day = day - 14 WHERE user_id = $1", [users.ann.id]);
    g = await call("GET");
    check(!g.lookUps.length, "ann not seen for two weeks: nothing is", g.lookUps);
    check(nexts.every((x) => !x.past), "every time the bot was told is now or later", nexts);
    check(nexts.every((x) => !x.idle), "and it's never told now with nothing to ask", nexts);
  } finally {
    await bot.close();
    if (!keep) await down(pool);
    if (listings) await pool.query("UPDATE app_settings SET value = $1 WHERE key = 'listings'", [JSON.stringify(listings)]);
    else await pool.query("DELETE FROM app_settings WHERE key = 'listings'");
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
