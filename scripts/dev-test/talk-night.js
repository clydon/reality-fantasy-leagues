/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: an episode with what was said on it (docs/PLAN-talk.md slice 3), to look at and to check: new-fixture.js's couch on Survivor 51 as it
// happened, through Episode 11, and what five made-up people said about it.
//
//   node scripts/dev-test/talk-night.js up [--case=few|busy|plain|empty]     the couch up; what was said put on it
//   node scripts/dev-test/talk-night.js say --case=<case>                    the couch as it is, what was said changed for another case
//   node scripts/dev-test/talk-night.js shots <outDir> [--case=few] [--as=before]   the pages at 390, whole and as they open
//   node scripts/dev-test/talk-night.js slow <outDir> [--held=11]            the page while its reads are held back: 1, 4 and 10 seconds, then whole
//   node scripts/dev-test/talk-night.js check <outDir>                       the page's behaviour, in a browser; exit 1 on a failure
//   node scripts/dev-test/talk-night.js down
//
//   few     an ordinary night: five lines and a GIF, two things scored as they happened
//   busy    a finale's worth: five people, forty lines, an answer or two
//   plain   the same as few with nothing scored: no minute known, so every line's under its own
//   empty   nobody's said a thing
//
// Alex, Riley, Jordan and Casey have seen Episode 11, Sam's on 10: who a held night is told to, and who Episode 10's box warns of.
// Needs .env.local's local database, migrated, .ui-atlas/tonight-round/real-seasons.json (Survivor 51's own results: tonight-round-world.js
// snapshot; never committed), and for shots and check a BASE (a dev server, or serve-routes.js with a package's pages).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const nf = require("./new-fixture");
const { sayOnNight } = require("./said-lines");

const EP = 11;
const SNAP = path.join(__dirname, "..", "..", ".ui-atlas", "tonight-round", "real-seasons.json");
const t = (s) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0) * 1000;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const GIFS = {
  fall: { id: "zt-fall", url: "https://static.klipy.com/ii/35ccce3d852f7995dd2da910f2abd795/77/6b/ZuakiCL7.gif", w: 498, h: 498, title: "Gaming Chair Fall" },
  yippee: { id: "zt-yippee", url: "https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/2a/02/rJIGwNoK1RxCPq7X.gif", w: 498, h: 498, title: "Big Eyes Yippee" },
};

// [who, minute (null: once it was over), words, { emoji, answers: the words it answers }]
const FEW = [
  ["riley", "12:10", "Why is nobody worried about the rice"],
  ["riley", "48:31", "Of course she did"],
  ["riley", "1:20:55", "He had it IN HIS POCKET", { emoji: { "💀": ["alex", "jordan"] } }],
  ["alex", "1:21:10", "I can't look"],
  ["jordan", null, "Sharonda is going to win this whole thing"],
];
const BUSY = [
  ["jordan", "0:40", "Everybody here?"],
  ["casey", "0:52", "Here with snacks"],
  ["riley", "1:10", "Two minutes late, what did I miss"],
  ["alex", "1:18", "A man walking on a beach"],
  ["riley", "12:10", "Why is nobody worried about the rice"],
  ["casey", "12:40", "Jordan is worried about the rice"],
  ["jordan", "12:55", "I'm very worried about the rice", { emoji: { "😂": ["alex", "casey", "riley"] } }],
  ["alex", "26:05", "This edit is telling me something and I don't like it"],
  ["riley", "26:30", "It's telling you to make tea"],
  ["casey", "33:15", "Eric has never once known what's going on"],
  ["jordan", "33:40", "And he's still here. That's a skill"],
  ["riley", "48:12", "SHE'S AHEAD"],
  ["casey", "48:25", "SHARONDA"],
  ["alex", "48:26", "Again??"],
  ["jordan", "48:31", "Of course she did"],
  ["riley", "48:50", "Send everyone home, it's over", { emoji: { "👏": ["casey"] } }],
  ["alex", "1:02:20", "She can just send him back to camp? Just like that?"],
  ["casey", "1:02:41", "He looks like he left the oven on"],
  ["riley", "1:14:02", "Play it"],
  ["jordan", "1:14:10", "Play it play it play it"],
  ["casey", "1:19:30", "He isn't going to play it"],
  ["alex", "1:20:35", "No"],
  ["riley", "1:20:38", "NO"],
  ["jordan", "1:20:39", "omg"],
  ["casey", "1:20:41", "nooooo"],
  ["riley", "1:20:55", "He had it IN HIS POCKET", { emoji: { "💀": ["alex", "jordan", "casey"], "😮": ["jordan"] } }],
  ["alex", "1:21:10", "I've had him on my team since September"],
  ["casey", "1:21:10", "We did this to ourselves", { answers: "I've had him on my team since September" }],
  ["jordan", "1:21:30", "Carter gave him that idol. He gave it to him and he left with it"],
  ["alex", "1:22:15", "I'm going to be thinking about this at work"],
  ["casey", "1:27:10", "Next time on: consequences"],
  ["riley", null, "Best one since the merge", { emoji: { "👍": ["alex"] } }],
  ["jordan", null, "Sharonda is going to win this whole thing"],
  ["casey", null, "Same sofa next week?"],
  ["alex", null, "Same sofa", { answers: "Same sofa next week?" }],
];
const CASES = {
  few: { lines: FEW, scored: true, gifs: [["jordan", GIFS.fall]] },
  busy: { lines: BUSY, scored: true, gifs: [["jordan", GIFS.fall], ["casey", GIFS.yippee]] },
  plain: { lines: FEW, scored: false, gifs: [["jordan", GIFS.fall]] },
  empty: { lines: [], scored: false, gifs: [] },
};

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

/** The couch up, on its real season; people by their own names; Casey, who only watches, on it. */
async function up(pool) {
  if (!fs.existsSync(SNAP)) throw new Error(`${SNAP} is missing: run tonight-round-world.js snapshot first`);
  const real = { ...JSON.parse(fs.readFileSync(SNAP, "utf8")).s51, chat: [] };
  const w = await nf.up(pool, { art: true, episodes: 13, through: EP, real, seen: { alex: EP, riley: EP, jordan: EP, sam: EP - 1 } });
  const q = (s, v) => pool.query(s, v).then((r) => r.rows);
  for (const [who, id] of Object.entries(w.users)) await q('UPDATE "user" SET name = $2 WHERE id = $1', [id, cap(who)]);
  await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, w.users.casey]);
  await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true", [w.users.casey, w.seasonId, EP]);
  // The real season's rulebook, where this database has it: its names for things are what make a win a win on the page.
  const cols = (await q("SELECT column_name AS c FROM information_schema.columns WHERE table_name = 'rulebooks' AND column_name NOT IN ('id', 'season_id') AND is_generated = 'NEVER'")).map((r) => `"${r.c}"`).join(", ");
  await q(`INSERT INTO rulebooks (season_id, ${cols}) SELECT $1, ${cols} FROM rulebooks r WHERE r.season_id = (SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = 'survivor' AND ss.season_number = 51)
             AND NOT EXISTS (SELECT 1 FROM rulebooks x WHERE x.season_id = $1)`, [w.seasonId]);
  await q("DELETE FROM chat_messages WHERE season_id = $1 OR league_id = ANY($2::uuid[])", [w.seasonId, Object.values(w.leagues)]);
  return w;
}

/** The couch that's up: its people, season and couch. */
async function found(pool) {
  const { rows: users } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const { rows: s } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = 'zt-nd-survivor' OR sh.name = 'ZT Survivor' LIMIT 1");
  const { rows: c } = await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' LIMIT 1");
  if (!s.length || !c.length) throw new Error("no couch up: talk-night.js up first");
  return { users: Object.fromEntries(users.map((u) => [u.username.slice(6), u.id])), seasonId: s[0].id, couchId: c[0].id };
}

/** What was said on Episode 11, for a case; what was there before goes. */
async function say(pool, w, name) {
  const c = CASES[name];
  if (!c) throw new Error(`--case is one of ${Object.keys(CASES).join(", ")}`);
  const q = (s, v) => pool.query(s, v).then((r) => r.rows);
  await q("DELETE FROM chat_messages WHERE season_id = $1", [w.seasonId]);
  await q("DELETE FROM live_results WHERE season_id = $1", [w.seasonId]);
  await q("DELETE FROM episode_gifs WHERE season_id = $1", [w.seasonId]);
  const ids = new Map();
  let minutesAgo = 600;
  for (const [who, at, text, more = {}] of c.lines) {
    const base = { seasonId: w.seasonId, episode: EP, userId: w.users[who], couchId: w.couchId, text, ago: `${--minutesAgo} minutes` };
    const id = at
      ? await sayOnNight(pool, { ...base, ms: t(at) })
      : (await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, episode, said_in, author_seen, created_at) VALUES ($1, $2, $3, $4, 'message', $5, $6, 'episode', $6, now() - $7::interval) RETURNING id", [w.couchId, w.seasonId, w.users[who], cap(who), text, EP, base.ago]))[0].id;
    ids.set(text, id);
    if (more.answers) await q("UPDATE chat_messages SET answers = $2 WHERE id = $1", [id, ids.get(more.answers)]);
    for (const [emoji, by] of Object.entries(more.emoji ?? {})) for (const b of by) await q("INSERT INTO chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)", [id, w.users[b], emoji]);
  }
  for (const [who, gif] of c.gifs) await q("INSERT INTO episode_gifs (user_id, season_id, episode, gif) VALUES ($1, $2, $3, $4)", [w.users[who], w.seasonId, EP, JSON.stringify(gif)]);
  if (c.scored) {
    // Scored as it happened, by Riley: who won Immunity, and who went home.
    const facts = await q("SELECT kind, castaway_name AS name, event_type AS type, method FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND (kind = 'elimination' OR (kind = 'event' AND event_type ILIKE '%immunity%'))", [w.seasonId, EP]);
    const tap = async (f, at) => {
      const [{ id }] = await q("INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, method, people) VALUES ($1, $2, $3, 'zt', $4, $5, $6, $7) RETURNING id", [w.seasonId, EP, w.couchId, f.kind, f.type ?? "", f.kind === "elimination" ? f.method || "Voted out" : null, [f.name]]);
      await q("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, 'live')", [id, w.users.riley, t(at)]);
    };
    const [won, out] = [facts.find((f) => f.kind === "event"), facts.find((f) => f.kind === "elimination")];
    if (!won || !out) throw new Error(`Episode ${EP} has no Immunity or nobody out: ${JSON.stringify(facts)}`);
    await tap(won, "48:20");
    await tap(out, "1:20:30");
  }
  return ids;
}

/** Somebody's browser, at 390, with what an arrival or a tour would put in the way left out. */
async function browse(who) {
  const { open } = require("./browser");
  return open({ user: `zt_nd_${who}`, pass: nf.PASSWORD, width: 390, height: 844, motion: "off", worker: false });
}
const BASE = process.env.BASE || "http://localhost:3000";

async function shots(pool, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const w = await found(pool);
  const name = arg("case", "few");
  const as = arg("as", "after");
  await say(pool, w, name);
  const S = `${BASE}/show/${w.seasonId}`;
  const PAGE = as === "before" ? "[data-foot-story]" : "[data-how-was-it]";
  for (const who of name === "few" ? ["alex", "sam"] : ["alex"]) {
    const b = await browse(who);
    const p = b.page;
    const shot = (n) => p.screenshot({ path: path.join(dir, `${as}-${name}-${n}.png`) });
    const whole = (n) => p.screenshot({ path: path.join(dir, `${as}-${name}-${n}-whole.png`), fullPage: true });
    const to = async (sel, n) => {
      const el = p.locator(sel).first();
      if (!(await el.count())) return console.log(`(${who}: no ${sel})`);
      await el.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 110 }));
      await p.waitForTimeout(500);
      await shot(n);
    };
    if (who === "alex") {
      await p.goto(`${S}/episodes?page=ep${EP}`, { waitUntil: "load" });
      await p.locator(PAGE).waitFor({ timeout: 45_000 });
      await p.waitForTimeout(1800);
      await shot("page");
      await whole("page");
      await to("[data-on-the-way]", "way");
      await to("[data-how-was-it], [data-foot]", "how");
      if (name === "few") {
        await p.goto(`${S}/episodes?page=ep${EP - 1}`, { waitUntil: "load" });
        await p.locator(PAGE).waitFor({ timeout: 45_000 });
        await p.waitForTimeout(1500);
        await shot("behind");
      }
      await p.goto(`${S}/tonight`, { waitUntil: "load" });
      await p.locator("[data-a2-on-couch]").waitFor({ timeout: 45_000 });
      await p.waitForTimeout(1800);
      await to("[data-a2-on-couch]", "tonight");
    } else {
      await p.goto(`${S}/episodes?page=ep${EP}`, { waitUntil: "load" });
      await p.locator("[data-not-seen]").waitFor({ timeout: 45_000 });
      await p.waitForTimeout(1800);
      await shot("held");
    }
    if (b.errors.length) console.log(`${who}: page errors`, b.errors.slice(0, 4));
    await b.close();
  }
}

/** The page with what was said on it slow to come (`--held=8` seconds): what stands there meanwhile, at 1, 4 and 10 seconds, and then the page. */
async function slow(pool, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const w = await found(pool);
  await say(pool, w, "few");
  const ms = Number(arg("held", "11")) * 1000;
  const b = await browse("alex");
  const p = b.page;
  await p.route(/\/api\/seasons\/[^/]+\/(talk|record)/, async (r) => {
    await new Promise((done) => setTimeout(done, ms));
    await r.continue().catch(() => {});
  });
  await p.goto(`${BASE}/show/${w.seasonId}/episodes?page=ep${EP}`, { waitUntil: "commit" });
  const t0 = Date.now();
  for (const s of [1, 4, 10]) {
    await p.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
    await p.screenshot({ path: path.join(dir, `slow-${s}.png`) });
  }
  await p.locator("[data-talk-at]").first().waitFor({ timeout: 60_000 });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: path.join(dir, "slow-in.png") });
  await b.close();
}

/** A page opened with what was said held back till `come()`, on a phone that's never had it: what was read last time is kept and drawn at once, so it's
 *  put away first, from an address with none of the app on it to keep it again. */
async function slowTalk(page, url, ready, look) {
  await page.goto(`${BASE}/api/me`);
  await page.evaluate(async () => {
    localStorage.clear();
    for (const d of await indexedDB.databases()) await new Promise((f) => { const r = indexedDB.deleteDatabase(d.name); r.onsuccess = r.onerror = r.onblocked = f; });
  });
  const TALK = /\/api\/seasons\/[^/]+\/talk/;
  let go = false;
  let asked = 0;
  // A screen's reads go as one call (data.ts sendTogether): refused, each goes on its own, and this one can be held.
  await page.route(/\/api\/screen/, (r) => r.fulfill({ status: 404, json: {} }));
  await page.route(TALK, async (r) => {
    asked++;
    while (!go) await new Promise((f) => setTimeout(f, 200));
    await r.continue().catch(() => {});
  });
  try {
    await page.goto(url, { waitUntil: "load" });
    await page.locator(ready).waitFor({ timeout: 45_000 });
    await look(() => asked, () => (go = true));
  } finally {
    go = true;
    await page.unroute(TALK);
    await page.unroute(/\/api\/screen/);
  }
}

async function checks(pool, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const w = await found(pool);
  let failed = 0;
  const check = (ok, what, got) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 400)})`}`);
    if (!ok) failed++;
  };
  await say(pool, w, "few");
  const S = `${BASE}/show/${w.seasonId}`;
  const b = await browse("alex");
  const p = b.page;
  const at = async (n) => {
    await p.goto(`${S}/episodes?page=ep${n}`, { waitUntil: "load" });
    await p.locator(`[data-record="${n}"] [data-how-was-it]`).waitFor({ timeout: 45_000 });
    await p.waitForTimeout(800);
  };
  const said = (sel) => p.locator(`${sel} [data-said]`).evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
  await at(EP);
  const held = await p.locator("[data-talk-at]").evaluateAll((els) => els.map((e) => [e.querySelector("[data-moment]")?.getAttribute("data-moment"), e.querySelectorAll("[data-said]").length]));
  check(held.length === 2 && /:out:/.test(held[0][0]) && held[0][1] === 2 && held[1][1] === 1, "who left and who won Immunity hold what was said as they did", held);
  const way = await said("[data-on-the-way]");
  check(way.length === 1 && /rice/.test(way[0]) && /12 minutes in/.test(await p.locator("[data-on-the-way]").innerText()), "the rest is under its minute", way);
  check((await said("[data-how-was-it]")).length === 1 && (await p.locator("[data-how-was-it] [data-gif-tile]").count()) === 1, "how it was: the words and the GIF");
  check((await p.locator("[data-ep-discuss], [data-foot] [data-gif-row]").count()) === 0, "no door to Chat, and no GIF row at the foot");
  check((await p.locator("[data-behind]").count()) === 0, "nobody to warn of on the latest");
  const boxes = async () => p.evaluate(() => ({ composer: document.querySelector("[data-composer]")?.getBoundingClientRect().toJSON(), wide: document.documentElement.scrollWidth }));
  check((await boxes()).wide === 390, "nothing wider than the phone", await boxes());

  // Saying something, then taking it back.
  await p.locator("[data-composer] textarea").fill("Said from the box");
  await p.locator('[data-composer] button[aria-label="Send"]').click();
  const mine = p.locator("[data-how-was-it] [data-said]", { hasText: "Said from the box" });
  await mine.waitFor({ timeout: 15_000 }).catch(() => {});
  await p.waitForTimeout(900);
  const seen = await mine.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 138; }).catch(() => false);
  check(seen, "sent: it's under How was it?, and the page has gone to it");
  await p.screenshot({ path: path.join(dir, "said.png") });
  const { rows } = await pool.query("SELECT said_in, episode, at_ms FROM chat_messages WHERE season_id = $1 AND text = 'Said from the box'", [w.seasonId]);
  check(rows.length === 1 && rows[0].said_in === "episode" && rows[0].episode === EP && rows[0].at_ms === null, "kept on Episode 11, at no minute", rows);
  await mine.locator("button").first().click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(dir, "back.png") });
  await p.locator("[data-unsay]").click();
  await mine.waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  check((await mine.count()) === 0 && !(await pool.query("SELECT 1 FROM chat_messages WHERE season_id = $1 AND text = 'Said from the box'", [w.seasonId])).rows.length, "taken back: gone from the page and the table");

  // An earlier one: who hasn't seen what you have.
  await p.locator("[data-composer] textarea").fill("Not sent yet");
  await at(EP - 1);
  check(/Don.t give away Episode 11\. Sam hasn.t seen it/.test(await p.locator("[data-behind]").innerText().catch(() => "")), "Episode 10's box says Sam hasn't seen 11", await p.locator("[data-composer]").innerText());
  // Three behind, one of them hiding where they are; then only that one.
  const seen10 = (who, seen, shares = true) =>
    pool.query("UPDATE show_follows SET seen_through = $3 WHERE season_id = $1 AND user_id = $2", [w.seasonId, w.users[who], seen]).then(() =>
      pool.query("INSERT INTO user_settings (user_id, share_where) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET share_where = $2", [w.users[who], shares]));
  const warned = async () => (await p.locator("[data-behind]").count()) ? (await p.locator("[data-behind]").innerText()).replace(/\s+/g, " ") : null;
  await seen10("casey", EP - 1);
  await seen10("riley", EP - 1, false);
  await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = ANY($1::text[])", [[w.users.jordan, w.users.riley], EP - 1]);
  await seen10("jordan", EP - 1);
  await at(EP - 1);
  const three = await warned();
  check(/^Don.t give away what comes next\. \w+, \w+ and \w+ haven.t seen Episode 11, and others may be further back$/.test(three ?? "") && !/Riley/.test(three), "three behind: all three by name, and Riley, who hides where they are, counted and not named", three);
  await p.screenshot({ path: path.join(dir, "behind-three.png") });
  await seen10("casey", EP);
  await seen10("jordan", EP);
  await seen10("sam", EP);
  await at(EP - 1);
  const some = "Don’t give away what comes next. Some of you may not have seen it";
  // (What was read last time is drawn first: on a slow machine the couch as it was, for a second or more.)
  const settles = async (want) => { for (let i = 0; i < 40 && (await warned()) !== want; i++) await p.waitForTimeout(250); return (await warned()) === want; };
  check(await settles(some), "only Riley, who hides where they are: nobody named, and it's said that somebody may be", await warned());
  await p.screenshot({ path: path.join(dir, "behind-some.png") });
  await seen10("riley", EP);
  await seen10("sam", 3);
  await at(EP - 1);
  check(await settles(some), "Sam on 3, who'll read it on getting there: the same, to the letter", await warned());
  await at(EP);
  check(await settles(null), "nobody to warn of on the latest, however far back somebody is", await warned());
  // Watching privately: nobody hears.
  await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId]);
  await at(EP);
  const hears = async () => (await p.locator("[data-who-hears]").innerText().catch(() => null));
  check((await hears()) === "Watching privately: what you say stays yours", "watching privately, the box says it stays yours", await hears());
  await p.screenshot({ path: path.join(dir, "private.png") });
  await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId]);
  // The send that fails after the page has moved on: the words are there on coming back.
  await at(EP);
  await p.route(/\/talk\/11/, async (r) => (r.request().method() === "POST" ? (await new Promise((f) => setTimeout(f, 2500)), r.abort()) : r.continue()));
  await p.locator("[data-composer] textarea").fill("Said as the signal went");
  await p.locator('[data-composer] button[aria-label="Send"]').click();
  await p.waitForTimeout(300);
  await p.locator(`[data-strip-ep="${EP - 1}"]`).click();
  await p.waitForTimeout(4000);
  check((await p.locator("[data-composer] textarea").inputValue()) !== "Said as the signal went", "a send that failed after moving on isn't put in another episode's box");
  await p.locator(`[data-strip-ep="${EP}"]`).click();
  await p.waitForTimeout(1500);
  check((await p.locator("[data-composer] textarea").inputValue()) === "Said as the signal went", "and is there on coming back", await p.locator("[data-composer] textarea").inputValue());
  await p.locator("[data-composer] textarea").fill("");
  await p.unroute(/\/talk\/11/);
  await seen10("sam", EP - 1);
  await seen10("riley", EP);
  await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = ANY($1::text[])", [[w.users.jordan, w.users.riley], EP]);
  await at(EP - 1);
  // What the box asks, on the smallest phone: on one line, whole.
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(400);
  const asks = await p.locator("[data-composer] textarea").evaluate((el) => {
    const c = document.createElement("canvas").getContext("2d");
    const s = getComputedStyle(el);
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return { wide: Math.ceil(c.measureText(el.placeholder).width), room: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) };
  });
  check(asks.wide <= asks.room, "what the box asks fits on one line at 320", asks);
  await p.setViewportSize({ width: 390, height: 844 });
  // By the strip, as a person goes: a page of its own, and words not sent are there on coming back.
  await p.locator("[data-composer] textarea").fill("Kept for ten");
  await p.locator(`[data-strip-ep="${EP}"]`).click();
  await p.locator(`[data-record="${EP}"] [data-how-was-it]`).waitFor({ timeout: 20_000 });
  await p.waitForTimeout(900);
  check((await p.locator("[data-composer]").count()) === 1 && (await p.locator("[data-composer] textarea").inputValue()) === "", "one box, and Episode 11's is empty");
  await p.locator(`[data-strip-ep="${EP - 1}"]`).click();
  await p.waitForTimeout(1500);
  check((await p.locator("[data-composer] textarea").inputValue()) === "Kept for ten", "back on 10: the words not sent are still there", await p.locator("[data-composer] textarea").inputValue());

  // The same episode's watch along, seen again: the same warning over its bar; privately, whose it is.
  const again = async () => {
    await p.goto(`${S}/tonight?page=watch&ep=${EP - 1}`, { waitUntil: "load" });
    await p.locator("[data-watch-start], [data-watch-bar] textarea, [data-watch-bar] input").first().waitFor({ timeout: 45_000 });
    if (await p.locator("[data-watch-start]").count()) {
      // (Its buttons move as what's read comes in, BACKLOG 859.)
      await p.waitForTimeout(1500);
      await p.locator("[data-watch-start] [data-start]").first().click({ timeout: 10_000 }).catch(() => {});
    }
    await p.locator("form[data-watch-bar]").waitFor({ timeout: 20_000 }).catch(() => {});
    await p.waitForTimeout(1500);
  };
  await again();
  check(/Don.t give away Episode 11\. Sam hasn.t seen it/.test((await warned()) ?? ""), "Episode 10's watch along, seen again, says it over its bar", await warned());
  const fits = await p.evaluate(() => { const [w, f] = [document.querySelector("[data-behind]"), document.querySelector("form[data-watch-bar]")].map((e) => e?.getBoundingClientRect()); return { gap: w && f ? Math.round(f.top - w.bottom) : null, foot: f ? Math.round(innerHeight - f.bottom) : null, wide: document.documentElement.scrollWidth }; });
  check(fits.gap === 0 && fits.foot >= 0 && fits.wide === 390, "on the bar, and both on the phone", fits);
  await p.screenshot({ path: path.join(dir, "again.png") });
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(dir, "again-320.png") });
  await p.setViewportSize({ width: 390, height: 844 });

  // Left running: the way back to it stands on the episode's box, never over it.
  await at(EP - 1);
  await p.locator("[data-watch-return]").waitFor({ timeout: 10_000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const stand = await p.evaluate(() => { const [r, c] = ["[data-watch-return]", "[data-composer]"].map((s) => document.querySelector(s)?.getBoundingClientRect()); return r && c ? { gap: Math.round(c.top - r.bottom) } : null; });
  check(!!stand && stand.gap >= 0, "with it left running, the way back stands on the box and not over it", stand);
  await p.screenshot({ path: path.join(dir, "return.png") });
  await p.locator("[data-watch-return-drop]").click({ timeout: 5000 }).catch(() => {});

  // Where a GIF goes, said as it is.
  const gifSheet = async () => {
    await at(EP - 1);
    await p.locator("[data-composer] button", { hasText: "GIF" }).first().click();
    await p.waitForTimeout(900);
    return (await p.locator("body").innerText()).replace(/\s+/g, " ");
  };
  const open = await gifSheet();
  check(/the couch sees it once they.ve watched/.test(open), "a GIF for the couch: they see it once they've watched", open.slice(-300));
  await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId]);
  const shut = await gifSheet();
  check(/only you see it while you watch privately/.test(shut), "watching privately: only you", shut.slice(-300));
  await p.screenshot({ path: path.join(dir, "gif-private.png") });
  await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId]);

  // What was said is slow to come: Tonight's card isn't held for it past three seconds, and it's there when it comes.
  await slowTalk(p, `${S}/tonight`, "[data-a2-on-couch]", async (asked, come) => {
    await p.locator("[data-night-talk]").waitFor({ timeout: 8_000 }).catch(() => {});
    check(asked() > 0 && (await p.locator('[data-night-talk="0"]').count()) === 1, "Tonight's card with the talk not come: there's a way in within a few seconds", asked());
    come();
    await p.locator('[data-night-talk="2"]').waitFor({ timeout: 15_000 }).catch(() => {});
    check((await p.locator('[data-night-talk="2"]').count()) === 1, "and what was said is there when it comes");
  });

  // Tonight's one card, and the way in.
  await p.goto(`${S}/tonight`, { waitUntil: "load" });
  await p.locator("[data-night-talk]").waitFor({ timeout: 45_000 });
  check((await p.locator("[data-last-discuss]").count()) === 0 && (await p.locator("[data-night-talk]").getAttribute("data-night-talk")) === "2", "Tonight: two lines on one card, and no Talk about", await p.locator("[data-a2-on-couch]").innerText());
  // (A link tapped within half a second of a page loaded whole is asked for and never opened, this one or the recap's: PLAN-talk.md, "Noticed".)
  await p.waitForTimeout(1500);
  await p.locator("[data-night-talk]").click();
  await p.waitForURL(/\/episodes/, { timeout: 15_000 });
  check(true, "which opens the episode");
  // (What this failed itself, the send above and slowTalk's screen call, is said in the console.)
  const ours = (e) => (/ERR_FAILED/.test(e) && /\/talk\/11/.test(e)) || /\/api\/screen/.test(e);
  const wrong = b.errors.filter((e) => !ours(e));
  check(!wrong.length, "no page errors (alex)", wrong.slice(0, 4));
  await b.close();

  // Sam, a night behind.
  const s = await browse("sam");
  await s.page.goto(`${S}/episodes?page=ep${EP}`, { waitUntil: "load" });
  await s.page.locator("[data-held-talk]").waitFor({ timeout: 45_000 }).catch(() => {});
  const row = await s.page.locator("[data-held-talk]").innerText().catch(() => "");
  check(/^Alex, Riley and others talked about Episode 11|^\w+(, \w+)? and (\w+|others) talked about Episode 11/.test(row) && /when you.ve seen it/.test(row), "Sam: who talked about 11, and nothing else", row);
  const all = await s.page.locator("body").innerText();
  check(!FEW.some(([, , text]) => all.includes(text)) && (await s.page.locator("[data-composer]").count()) === 0, "none of the words, and no box");
  // Who's still in, under it, isn't held for it either.
  await slowTalk(s.page, `${S}/episodes?page=ep${EP}`, "[data-not-seen]", async (asked, come) => {
    await s.page.waitForTimeout(4500);
    check(asked() > 0 && (await s.page.locator("[data-still-in]").count()) === 1 && (await s.page.locator("[data-held-talk]").count()) === 0, "the talk not come: the page under it is there all the same", asked());
    come();
    await s.page.locator("[data-held-talk]").waitFor({ timeout: 15_000 }).catch(() => {});
    check((await s.page.locator("[data-held-talk]").count()) === 1, "and who talked about it when it comes");
  });
  check(!s.errors.filter((e) => !ours(e)).length, "no page errors (sam)", s.errors.slice(0, 4));
  await s.page.screenshot({ path: path.join(dir, "held.png") });
  await s.close();

  // A couch of one: whoever's said something is heard by whoever joins, and the box and Tonight's row both say so.
  const { rows: others } = await pool.query("SELECT to_jsonb(m) AS row FROM couch_members m WHERE couch_id = $1 AND user_id <> $2", [w.couchId, w.users.alex]);
  await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id <> $2", [w.couchId, w.users.alex]);
  try {
    await say(pool, w, "empty");
    const alone = "Just you on this couch so far: what you say waits for whoever joins";
    const o = await browse("alex");
    const words = async (sel) => {
      await o.page.locator(sel).first().waitFor({ timeout: 45_000 }).catch(() => {});
      await o.page.waitForTimeout(800);
      return (await o.page.locator(sel).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    };
    await o.page.goto(`${S}/tonight`, { waitUntil: "load" });
    const row = await words('[data-night-talk="0"]');
    check(row === `Say something about Episode ${EP} ${alone}`, "a couch of one, Tonight's row: say something, and who it waits for", row);
    await o.page.locator('[data-night-talk="0"]').evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 300 })).catch(() => {});
    await o.page.waitForTimeout(600);
    await o.page.screenshot({ path: path.join(dir, "alone-tonight.png") });
    for (const n of [EP, EP - 1]) {
      await o.page.goto(`${S}/episodes?page=ep${n}`, { waitUntil: "load" });
      const box = await words("[data-who-hears]");
      check(box === alone && (await o.page.locator("[data-behind]").count()) === 0, `its box on Episode ${n} says the same, and warns of nobody`, box);
    }
    await o.page.locator("[data-composer] textarea").fill("Said to an empty couch");
    await o.page.locator('[data-composer] button[aria-label="Send"]').click();
    await o.page.locator("[data-how-was-it] [data-said]", { hasText: "Said to an empty couch" }).waitFor({ timeout: 15_000 }).catch(() => {});
    await o.page.waitForTimeout(1200);
    const kept = await pool.query("SELECT couch_id = $2 AS on_couch, said_in FROM chat_messages WHERE season_id = $1 AND text = 'Said to an empty couch'", [w.seasonId, w.couchId]);
    check(kept.rows.length === 1 && kept.rows[0].on_couch === true && kept.rows[0].said_in === "episode", "what's said there is on the couch, so whoever joins has it", kept.rows);
    await o.page.screenshot({ path: path.join(dir, "alone.png") });
    await o.page.setViewportSize({ width: 320, height: 640 });
    await o.page.waitForTimeout(400);
    const at320 = await o.page.evaluate(() => ({ wide: document.documentElement.scrollWidth, box: document.querySelector("[data-composer]").getBoundingClientRect().height }));
    check(at320.wide === 320 && at320.box < 200, "and at 320 it fits", at320);
    await o.page.screenshot({ path: path.join(dir, "alone-320.png") });
    check(!o.errors.length, "no page errors (alone)", o.errors.slice(0, 4));
    await o.close();
  } finally {
    for (const { row } of others) await pool.query("INSERT INTO couch_members SELECT * FROM jsonb_populate_record(NULL::couch_members, $1::jsonb) ON CONFLICT DO NOTHING", [JSON.stringify(row)]);
    await say(pool, w, "few");
  }
  return failed;
}

module.exports = { up, say, found, EP, CASES, GIFS };

if (require.main === module)
  (async () => {
    const DB = process.env.AUTH_DATABASE_URL || "";
    if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
    const pool = new Pool({ connectionString: DB });
    let failed = 0;
    try {
      if (args[0] === "up") {
        const w = await up(pool);
        await say(pool, w, arg("case", "few"));
        console.log(`up: /show/${w.seasonId}/episodes?page=ep${EP}, as zt_nd_alex (password ${nf.PASSWORD})`);
      } else if (args[0] === "say") await say(pool, await found(pool), arg("case", "few"));
      else if (args[0] === "shots") await shots(pool, args[1]);
      else if (args[0] === "slow") await slow(pool, args[1]);
      else if (args[0] === "check") failed = await checks(pool, args[1]);
      else if (args[0] === "down") await nf.down(pool);
      else throw new Error("up, say, shots, slow, check or down: see the top of this file");
    } finally {
      await pool.end();
    }
    if (args[0] === "check") console.log(failed ? `\n${failed} failed` : "\nThe page holds.");
    process.exit(failed ? 1 : 0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
