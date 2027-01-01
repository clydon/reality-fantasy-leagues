// Dev-only: a night of a show's polls on real pages (docs/PLAN-show-nights.md step 1; src/new/show/night-polls.tsx), on a made-up couch and a season of its own, so nobody's league or show is
// touched. It takes a picture of each moment and checks what a picture can't: what the server tells somebody before they've answered, after, and about a word said late.
//
//   BASE=http://localhost:3099 node scripts/dev-test/night-polls-look.js <out dir> [--parts=vote,twelve,two,alone,crew,late,call,phones,together,small,full] [--size=412x760] [--keep]
//
//   vote     a vote and somebody going, on live television, five of you: it comes down, yours, the others', folded, opened again, the vote's, the end's, the night's line; somebody typing; the make sheet
//   twelve   the same with twelve on the couch · two · alone
//   crew     a show where nobody wins and nobody has to leave, with a made-up crew: all three forms
//   late     somebody watching days after, its results in: the same questions, everybody's answers once they've said theirs, and the app's own calls offered again
//   call     a friend's call in their own words on the same night: it comes down as it always did (the clock's shared: use-up.ts), goes once it's answered, and a poll waits for it
//   phones   two people signed in on two phones, everything said by a tap: each sees the other's only after their own, and how long it takes; one said with no signal; two put away, and it's quiet
//   together a night planned with the couch, live, on two phones and one clock: a poll on both, and one that comes due in an advert
//   small    all three forms at 360 x 640 with motion turned down
//   full     twenty to choose from, and a small phone (360 x 640)
//
// The season is a copy of a real one's cast, rules and results (--from=<season id>, Survivor 51 where it's in the database) as far as the episode before, under a zt- show; everything goes at
// the end. Needs a server on BASE with no bot, and a local database. Password: zt-pass-12345.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { sayOnNight } = require("./said-lines");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("A local database only");
const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/night-polls");
const PARTS = opt("parts", "vote,twelve,two,alone,crew,late,call,phones,together,small,full").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const PASS = "zt-pass-12345";
const MIN = 60_000;
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more && !yes ? `  (${String(more).replace(/\s+/g, " ").slice(0, 1200)})` : ""}`));
const NAMES = ["Sam", "Rose", "Mo", "Kim", "Dev", "Jo", "Lee", "Nia", "Abe", "Val", "Gus", "Tess"];
const CREW = ["Bea", "Callum", "Dita", "Finn", "Greta", "Hugo", "Isla", "Marek", "Orla", "Theo"];
const LINES = ["nobody here has slept", "he is being so nice. suspicious", "I can hear somebody packing a bag", "this music means something"];

const pool = new Pool({ connectionString: DB });
const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
async function down() {
  // (A game a check started on it, check-who-hears.js's.)
  await pool.query(`DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name = 'ZT night polls')`);
  await pool.query(`DELETE FROM shows WHERE slug LIKE 'zt-np-%'`);
  await pool.query(`DELETE FROM couches WHERE name = 'ZT night polls'`);
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_np\\_%'`);
}
/** A couch of `n`, level on a season of its own up to the episode before `episode`, which came on `into` minutes ago. */
async function up({ n, episode, minutes, into, crew = null, blocks = null, results = false }) {
  await down();
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASS);
  const users = [];
  for (const name of NAMES.slice(0, n)) {
    const [id, username] = [`zt-np-${name.toLowerCase()}`, `zt_np_${name.toLowerCase()}`];
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, true, now() - interval '40 days', now())`, [id, name, `${username}@example.invalid`, username]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
    await pool.query("INSERT INTO user_settings (user_id, tour_seen_at) VALUES ($1, now()) ON CONFLICT (user_id) DO UPDATE SET tour_seen_at = now()", [id]);
    users.push({ id, name, username });
  }
  const couch = (await one("INSERT INTO couches (name, created_by) VALUES ('ZT night polls', $1) RETURNING id", [users[0].id])).id;
  for (const u of users) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch, u.id, u === users[0] ? "owner" : "member"]).catch(() => pool.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, u.id]));
  const from = opt("from", "") || (await one(`SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'survivor' AND ss.season_number = 51`)).id;
  const show = (await one("INSERT INTO shows (slug, name, kind, format, art_url) SELECT $2, $3, $4, sh.format, CASE WHEN $4 = 'series' THEN NULL ELSE sh.art_url END FROM shows sh JOIN show_seasons ss ON ss.show_id = sh.id WHERE ss.id = $1 RETURNING id", [from, `zt-np-${crew ? "crew" : "vote"}`, crew ? "All Hands" : "The Island", crew ? "series" : "competition"])).id;
  const season = (await one("INSERT INTO show_seasons (show_id, season_number, name, status, episode_count) VALUES ($1, 1, $2, 'airing', 14) RETURNING id", [show, crew ? "All Hands 1" : "The Island 1"])).id;
  if (crew) for (const [i, name] of crew.entries()) await pool.query("INSERT INTO season_cast (season_id, name, sort_order) VALUES ($1, $2, $3)", [season, name, i]);
  else await pool.query("INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order, goes_by) SELECT $1, name, tribe_name, photo_url, sort_order, goes_by FROM season_cast WHERE season_id = $2", [season, from]);
  await pool.query("INSERT INTO rulebooks (name, kind, owner_kind, season_id, status, blocks, aliases, phase_starts) SELECT 'zt', $3, 'season', $1, 'in_force', COALESCE($4::jsonb, blocks), CASE WHEN $4::jsonb IS NULL THEN aliases ELSE '{}' END, CASE WHEN $4::jsonb IS NULL THEN phase_starts ELSE '{}' END FROM rulebooks WHERE season_id = $2 AND owner_kind = 'season' AND status = 'in_force'", [season, from, crew ? "series" : "competition", blocks && JSON.stringify(blocks)]);
  if (!crew) await pool.query("INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, units) SELECT $1, episode_number, post_merge, kind, castaway_name, method, event_type, status, units FROM season_decisions WHERE season_id = $2 AND status = 'accepted' AND episode_number < $3", [season, from, episode + (results ? 1 : 0)]);
  for (const u of users) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, true)", [u.id, season, episode - 1]);
  const w = { users, couch, season, episode, minutes };
  await air(w, into);
  return w;
}
/** The episode came on `into` minutes ago; the others are on it too, live. */
async function air(w, into) {
  await pool.query("DELETE FROM season_episodes WHERE season_id = $1", [w.season]);
  await pool.query("INSERT INTO season_episodes (season_id, number, air_at, runtime_min) SELECT $1, n, now() - make_interval(secs => $2) + make_interval(days => 7 * (n - $3)), $4 FROM generate_series(1, 14) n", [w.season, into * 60, w.episode, w.minutes]);
  await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
  for (const u of w.users.slice(1)) {
    const { id } = await one("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, $2, $3, $4, 'live', $5, now()) RETURNING id", [w.season, w.episode, w.couch, u.id, Math.min(5 * 60 * MIN, Math.round(into * 0.75 * MIN))]);
    await pool.query("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '2 hours')", [id, u.id]);
  }
}
const talk = async (w, ms) => {
  for (const [i, text] of LINES.entries()) if (w.users.length > 1) await sayOnNight(pool, { seasonId: w.season, episode: w.episode, ms: ms - (LINES.length - i) * 40_000, userId: w.users[1 + (i % (w.users.length - 1))].id, couchId: w.couch, text, ago: "5 minutes" });
};
/** What a friend says to one: as the app keeps it, the couch's room moving with it. */
const says = (w, u, poll, answer, at = 1000, asked = at) => pool.query("INSERT INTO night_poll_answers (user_id, season_id, episode, poll, couch_id, answer, asked_ms, at_ms) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, season_id, episode, poll) DO UPDATE SET answer = EXCLUDED.answer", [u.id, w.season, w.episode, poll, w.couch, answer, asked, at]);

async function phone(w, size = [W, H], who = 0, motion = "on") {
  const b = await open({ user: w.users[who].username, pass: PASS, width: size[0], height: size[1], motion });
  b.page.setDefaultTimeout(20_000);
  const p = b.page;
  const read = { last: null };
  p.on("response", async (r) => {
    // (Tonight, under it, reads the calls too, with no place in the episode: that one has no polls.)
    if (/\/watch\/\d+\/(calls\?.*\bat=|polls\b)/.test(r.url()) && r.ok()) read.last = (await r.json().catch(() => null)) ?? read.last;
  });
  const shot = async (name, ms = 700) => (await p.waitForTimeout(ms), await p.screenshot({ path: path.join(OUT, `${name}.png`) }), console.log(`  ${name}`));
  const into = async (how = "join-live") => {
    await p.goto(`${BASE}/show/${w.season}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load", timeout: 180_000 });
    const start = p.locator(`[data-start="${how}"]`).first();
    await start.or(p.locator("[data-watch-say]")).first().waitFor({ timeout: 120_000 });
    if (await start.count()) await start.click();
    await p.locator("[data-watch-say]").waitFor();
  };
  /** The page opened again where the airing is by now. (Its own clock let go of: the fixture's moved the airing, and nobody's phone does that.) */
  const again = async () => {
    await p.goto("about:blank");
    await p.goto(BASE + "/about", { waitUntil: "commit" }).catch(() => {});
    await p.evaluate(() => Object.keys(localStorage).filter((k) => /^gys-watch/.test(k)).forEach((k) => localStorage.removeItem(k)));
    await into();
  };
  const polls = (q) => (read.last?.polls?.polls ?? read.last?.polls ?? []).find?.((x) => x.key === q);
  const card = p.locator("[data-poll]");
  return { b, p, read, shot, into, again, polls, card, close: () => b.close() };
}
const text = (l) => l.innerText({ timeout: 4000 }).then((t) => t.replace(/\s+/g, " ").trim(), () => "");
/** Everything asked is wholly on the phone, and nothing runs past its edge. */
const fits = (p) => p.evaluate(() => {
  const c = document.querySelector("[data-poll]")?.getBoundingClientRect();
  const say = document.querySelector("[data-watch-say]")?.getBoundingClientRect();
  const out = [...document.querySelectorAll("[data-poll-answer]")].filter((x) => { const r = x.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).length;
  return { wide: document.documentElement.scrollWidth <= innerWidth, out, under: c && say ? Math.round(say.top - c.bottom) : null };
});

async function vote(n, tag, deep) {
  const w = await up({ n, episode: 12, minutes: 90, into: 65.2 });
  const x = await phone(w);
  const { p, card, shot } = x;
  await talk(w, 45 * MIN);
  await x.into();
  await p.waitForTimeout(3500);
  if (deep) {
    ok(!(await card.count()), "nothing's asked before it's due");
    await p.locator("[data-watch-say]").click();
    await p.keyboard.type("wait");
    await p.waitForTimeout(28_000);
    ok(!(await card.count()), "nor over somebody typing, once it is");
    await p.locator("[data-watch-say]").fill("");
    await p.locator("[data-watch-say]").blur();
  }
  await card.waitFor({ timeout: 60_000 });
  ok(/who should go home/i.test(await text(card)), `${tag}: it's the vote's`, await text(card));
  const [first] = await p.locator("[data-poll] [data-poll-answer]").evaluateAll((els) => els.map((e) => e.dataset.pollAnswer));
  if (n > 1) await says(w, w.users[1], "home", first);
  if (n > 1) await p.waitForTimeout(6000);
  if (n > 1) ok(x.polls("home")?.given === null, `${tag}: nobody's told what a friend said till they've said theirs`, JSON.stringify(x.polls("home")));
  const f = await fits(p);
  ok(f.wide && !f.out && f.under >= 100, `${tag}: all of them in sight, and the talk under it`, JSON.stringify(f));
  await shot(`${tag}-1-asks`);
  const faces = p.locator("[data-poll] [data-poll-answer]");
  const names = await faces.count();
  await faces.nth(1).click();
  if (n > 1) ok(await p.locator("[data-poll] [data-chip-of]").nth(1).waitFor({ timeout: 12_000 }).then(() => true, () => false), `${tag}: yours, and then theirs`);
  await shot(`${tag}-2-mine`, 700);
  const keys = await faces.evaluateAll((els) => els.map((e) => e.dataset.pollAnswer));
  for (const [i, u] of w.users.slice(2).entries()) await says(w, u, "home", keys[[1, 1, 2, 1, 5, 3, 1, 0, 4, 1][i] % names]);
  await p.locator('[data-poll-stage="sum"]').waitFor({ timeout: 15_000 });
  await shot(`${tag}-3-all`, 900);
  console.log(`  says: ${await text(p.locator("[data-poll-words]"))}`);
  await p.locator('[data-poll-line="home"]').waitFor({ timeout: 25_000 });
  await shot(`${tag}-4-line`, 900);
  if (!deep) {
    await p.locator('[data-poll-line="home"]').click();
    await shot(`${tag}-5-again`, 900);
    return x.close();
  }
  // Said late, by somebody who's seen how it went: not till you're there.
  await says(w, w.users[4], "home", keys[0], 88 * MIN, 50 * MIN);
  await pool.query("UPDATE night_poll_answers SET at_ms = $2, asked_ms = $3 WHERE user_id = $1", [w.users[4].id, 88 * MIN, 50 * MIN]);
  await p.waitForTimeout(6500);
  ok(x.polls("home")?.given?.every((g) => g.name !== "Dev"), "a word said long after its moment waits for you to get there", JSON.stringify(x.polls("home")?.given));
  // The sheet a call's made from: nothing the app would have to be told the answer to.
  await p.locator("[data-watch-bar] button").last().click();
  await p.locator("[data-call-squares]").waitFor();
  await shot("vote-6-make", 900);
  const offered = x.read.last?.offers?.map((o) => o.form) ?? [];
  ok(offered.length === 1 && offered[0] === "own", "with no results, only what a friend types is offered", offered.join());
  await p.keyboard.press("Escape");
  // On to the vote itself, then its end.
  await air(w, 87.2);
  for (const u of w.users.slice(1)) await says(w, u, "call", { Rose: "1", Mo: "0", Kim: "1", Dev: "1" }[u.name]);
  await x.again();
  await card.waitFor({ timeout: 60_000 });
  ok(/right call/i.test(await text(card)), "after the vote's surely been: Right call?", await text(card));
  await shot("vote-7-call");
  await p.locator('[data-poll-answer="1"]').click();
  await shot("vote-8-call-all", 1200);
  await p.locator('[data-poll-line="call"]').waitFor({ timeout: 25_000 });
  for (const [i, u] of w.users.slice(1).entries()) await says(w, u, "best", keys[[3, 4, 3, 5][i]]);
  await air(w, 89.7);
  await x.again();
  await card.waitFor({ timeout: 60_000 });
  ok(/best night/i.test(await text(card)), "and as it ends: Who had the best night?", await text(card));
  await p.locator(`[data-poll-answer="${keys[3]}"]`).click();
  await shot("vote-9-best", 1200);
  await p.locator("[data-poll-made]").waitFor({ timeout: 30_000 });
  await shot("vote-10-made", 900);
  console.log(`  the night: ${await text(p.locator("[data-poll-made]"))}`);
  ok(!/voted out|went home/i.test(await text(p.locator("[data-poll-made]"))), "the night's line says what you said");
  await p.locator("[data-watch-clock]").click();
  await p.locator('[data-watch-nudge="end"]').click();
  await p.locator("[data-watch-end]").waitFor();
  await shot("vote-11-end", 1200);
  const said = [...new Set(x.b.errors)].filter((e) => !/favicon/.test(e));
  ok(!said.length, "nothing the page complained of", said.slice(0, 3).join(" | "));
  await x.close();
}

async function crew() {
  const blocks = require("../../src/lib/game/formats/library/below-deck.rulebook.json");
  const w = await up({ n: 5, episode: 12, minutes: 60, into: 17.4, crew: CREW, blocks: blocks.blocks ?? blocks });
  const x = await phone(w);
  const { p, card, shot } = x;
  await talk(w, 12 * MIN);
  await x.into();
  await card.waitFor({ timeout: 90_000 });
  console.log(`  asks: ${await text(p.locator("[data-poll-ask]"))}`);
  await shot("crew-1-asks");
  const keys = await p.locator("[data-poll] [data-poll-answer]").evaluateAll((els) => els.map((e) => e.dataset.pollAnswer));
  const key = await card.getAttribute("data-poll");
  for (const [i, u] of w.users.slice(1).entries()) await says(w, u, key, keys[[2, 7, 2, 4][i]]);
  await p.locator(`[data-poll-answer="${keys[2]}"]`).click();
  await shot("crew-2-all", 2500);
  // Put away, twice: it's quiet after.
  await air(w, 37);
  await x.again();
  await card.waitFor({ timeout: 90_000 });
  await shot("crew-3-sides");
  const second = await card.getAttribute("data-poll");
  await p.locator('[data-poll] [data-mid-away]').click();
  await p.waitForTimeout(1500);
  ok(!(await card.count()) && !(await p.locator(`[data-poll-line="${second}"]`).count()), "put away with nobody else in it, it's nothing: no card and no line");
  await says(w, w.users[1], second, "0");
  await p.waitForTimeout(7000);
  ok((await p.locator(`[data-poll-line="${second}"]`).count()) === 1 && x.polls(second)?.given?.length === 1, "a friend's answer to one you put away is yours to see", JSON.stringify(x.polls(second)));
  await x.close();
  // The number, as an odd week ends, on the page there.
  const w2 = await up({ n: 5, episode: 13, minutes: 60, into: 58, crew: CREW, blocks: blocks.blocks ?? blocks });
  const y = await phone(w2);
  await y.into();
  for (const [i, u] of w2.users.slice(1).entries()) await says(w2, u, "give", ["7", "10", "6", "5"][i]);
  await y.p.locator("[data-watch-clock]").click();
  await y.p.locator('[data-watch-nudge="end"]').click();
  await y.p.locator("[data-watch-end]").waitFor();
  await y.shot("crew-4-end", 1500);
  if (await y.p.locator('[data-poll="give"]').count()) {
    await y.p.locator('[data-poll="give"] [data-poll-answer="8"]').click();
    await y.shot("crew-5-number", 2000);
    await y.p.locator("[data-watch-end]").evaluate((e) => e.scrollTo(0, 9999));
    await y.shot("crew-6-end-made", 600);
  } else ok(false, "the last is asked on the page at its end");
  await y.close();
}

async function late() {
  const w = await up({ n: 5, episode: 12, minutes: 90, into: 6 * 24 * 60, results: true });
  await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
  const x = await phone(w);
  const { p, card, shot } = x;
  await x.into("stream");
  for (let i = 0; i < 40 && !x.read.last?.polls?.people; i++) await p.waitForTimeout(500);
  ok((x.read.last?.offers?.length ?? 0) > 3, "with its results in, the app's own calls are offered again", x.read.last?.offers?.length);
  const ids = (await pool.query("SELECT id FROM season_cast WHERE season_id = $1 ORDER BY name", [w.season])).rows.map((r) => r.id);
  const inIt = x.read.last?.polls?.people?.map((q) => q.key) ?? ids;
  for (const [i, u] of w.users.slice(1).entries()) await says(w, u, "home", inIt[[1, 1, 2, 1][i]], 45 * MIN);
  await p.locator("[data-watch-clock]").click();
  await p.waitForTimeout(600);
  await p.locator("[data-watch-time]").fill("45:50");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  if (!(await card.count())) await card.waitFor({ timeout: 60_000 }).catch(() => {});
  await shot("late-1-asks", 900);
  if (await card.count()) {
    ok(x.polls("home")?.given == null, "days after, still nothing of theirs before yours");
    await p.locator("[data-poll] [data-poll-answer]").nth(2).click();
    await shot("late-2-all", 2500);
    ok(x.polls("home")?.given?.length === 5, "and then everybody's", JSON.stringify(x.polls("home")?.given));
  } else ok(false, "days after, the same question at the same place");
  await x.close();
}

async function call() {
  const w = await up({ n: 3, episode: 12, minutes: 90, into: 64.9 });
  const x = await phone(w);
  const { p, card, shot } = x;
  await x.into();
  await p.waitForTimeout(4000);
  const at = Number(await p.locator("[data-watch-clock]").getAttribute("data-watch-clock")) * 1000;
  const ask = { id: "own", form: "own", question: "Does somebody cry?", answers: "yesNo", options: ["Yes", "No"], segment: null, segmentName: null, entry: null, scoreMoment: null, moments: [], ways: [], next: false, settler: "couch" };
  await pool.query("INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, 120000, 'live', now() - interval '12 seconds')", [w.season, w.episode, w.couch, w.users[1].id, JSON.stringify(ask), JSON.stringify({ segment: null, moments: [], ways: [], nth: 1, afterMs: at }), at]);
  const plate = p.locator("[data-show-ask]");
  await plate.waitFor({ timeout: 20_000 });
  await shot("call-1", 900);
  await p.waitForTimeout(9000);
  ok((await plate.count()) === 1 && !(await card.count()), "a friend's call is up, and the poll that's come due waits for it");
  await p.locator('[data-show-ask] [data-mid-answer="Yes"]').click();
  await p.waitForTimeout(1500);
  ok((await plate.getAttribute("data-show-ask-phase")) === "mine", "yours, still to change");
  await plate.waitFor({ state: "detached", timeout: 6000 }).then(() => ok(true, "and it goes, three seconds on"), () => ok(false, "and it goes, three seconds on"));
  await card.waitFor({ timeout: 45_000 }).then(() => ok(true, "then the poll comes"), () => ok(false, "then the poll comes"));
  await shot("call-2", 700);
  ok((await pool.query("SELECT 1 FROM show_call_answers a JOIN show_calls c ON c.id = a.call_id WHERE c.season_id = $1 AND a.user_id = $2 AND a.answer = 'Yes'", [w.season, w.users[0].id])).rows.length === 1, "their answer's in");
  await x.close();
}

/** The airing moved on, with nobody put on it: the phones say who's on. */
const shift = async (w, into) => (await air(w, into), await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]));
const face = (x, who) => x.p.locator(`[data-poll] [data-chip-of="${who.id}"]`);
const tapped = (x, i) => x.p.locator("[data-poll] [data-poll-answer]").nth(i).click();
/** Nothing in the card has been scrolled: it's clipped, and a tap on something in it is no reason to move it. */
const still = (x) => x.p.evaluate(() => [...document.querySelectorAll("[data-poll-place], [data-poll-place] *")].filter((e) => e.scrollTop || e.scrollLeft).length === 0);
/** How long till it's there, in seconds; null where it never is. */
const until = async (l, ms = 25_000) => {
  const t = Date.now();
  return l.first().waitFor({ timeout: ms }).then(() => Math.round((Date.now() - t) / 100) / 10, () => null);
};

async function phones() {
  const w = await up({ n: 2, episode: 12, minutes: 90, into: 64.6 });
  await shift(w, 64.6);
  const [sam, rose] = w.users;
  const [a, b] = [await phone(w), await phone(w, [W, H], 1)];
  await a.into();
  await b.into();
  await Promise.all([a, b].map((x) => x.card.waitFor({ timeout: 120_000 })));
  await tapped(a, 1);
  await face(a, sam).waitFor();
  // (Longer than the night's own asking takes: she'd have it by now if she was ever going to.)
  await a.p.waitForTimeout(9000);
  ok(b.polls("home")?.given === null && !(await face(b, sam).count()) && !(await text(b.card)).includes("Sam"), "Rose hasn't said: nothing of Sam's reaches her phone", JSON.stringify(b.polls("home")));
  await b.shot("phones-1-rose-before", 100);
  await tapped(b, 2);
  const [hers, his] = await Promise.all([until(face(b, sam)), until(face(a, rose))]);
  ok(hers !== null && hers < 3, `she says hers, and Sam's is there in ${hers} s`);
  if (await a.card.count()) ok(his !== null && his <= 8, `and hers is on Sam's in ${his} s (the night asks every 5)`);
  else {
    await a.p.locator('[data-poll-line="home"]').waitFor();
    for (let i = 0; i < 20 && !/both|Rose/.test(await text(a.p.locator('[data-poll-line="home"]'))); i++) await a.p.waitForTimeout(500);
    ok(/both|Rose/.test(await text(a.p.locator('[data-poll-line="home"]'))), "and hers is on Sam's line", await text(a.p.locator('[data-poll-line="home"]')));
  }
  await a.shot("phones-2-sam-after", 500);
  // With no signal: his stands on his own phone, and gets there once it's back.
  await shift(w, 87.0);
  await a.again();
  await b.again();
  await Promise.all([a, b].map((x) => x.card.waitFor({ timeout: 120_000 })));
  await a.p.context().setOffline(true);
  await tapped(a, 1);
  ok((await until(face(a, sam), 3000)) !== null, "with no signal, his is on his own card as he taps it");
  await a.p.waitForTimeout(6000);
  ok(await still(a), "nothing in the card has moved under the tap");
  await a.shot("phones-3-no-signal", 100);
  const kept = async () => (await pool.query("SELECT answer FROM night_poll_answers WHERE season_id = $1 AND user_id = $2 AND poll = 'call'", [w.season, sam.id])).rows[0]?.answer ?? null;
  ok((await kept()) === null, "and it hasn't got anywhere");
  await tapped(b, 0);
  await b.p.waitForTimeout(1500);
  ok(b.polls("call")?.given?.length === 1, "Rose says hers, and hers is all there is", JSON.stringify(b.polls("call")?.given));
  await a.p.context().setOffline(false);
  const t = Date.now();
  while ((await kept()) === null && Date.now() - t < 40_000) await a.p.waitForTimeout(300);
  ok((await kept()) === "1", `the signal's back, and it goes (${Math.round((Date.now() - t) / 100) / 10} s)`);
  await a.p.waitForTimeout(8000);
  const both = (x) => x.polls("call")?.given?.map((g) => `${g.name} ${g.answer}`).sort().join();
  ok(both(a) === "Rose 0,Sam 1" && both(b) === "Rose 0,Sam 1", "and each has the other's", `${both(a)} | ${both(b)}`);
  for (const [who, x] of [["Sam", a], ["Rose", b]]) {
    const said = [...new Set(x.b.errors)].filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|favicon/.test(e));
    ok(!said.length, `${who}'s page complained of nothing`, said.slice(0, 3).join(" | "));
  }
  await a.close();
  await b.close();

  // Two put away unanswered, and it's quiet: the third comes to nobody but the one who's still playing.
  const blocks = require("../../src/lib/game/formats/library/below-deck.rulebook.json");
  const v = await up({ n: 2, episode: 12, minutes: 60, into: 17.6, crew: CREW, blocks: blocks.blocks ?? blocks });
  await shift(v, 17.6);
  const [c, d] = [await phone(v), await phone(v, [W, H], 1)];
  await c.into();
  await d.into();
  for (const [i, into] of [[0, 17.6], [1, 36.6]]) {
    if (i) {
      await shift(v, into);
      await c.again();
      await d.again();
    }
    await c.card.waitFor({ timeout: 120_000 });
    await c.p.locator("[data-poll] [data-mid-away]").click();
    await c.card.waitFor({ state: "detached" });
  }
  await shift(v, 59.0);
  await c.again();
  await d.again();
  // (She'd one up unanswered as her phone was opened again, each time.)
  await until(d.p.locator('[data-poll-line="week"]'), 12_000);
  ok((await d.p.locator("[data-poll-line]").count()) === 2 && !(await d.p.locator('[data-poll="week"]').count()), "what was up as the app closed is a line in the talk, not asked again twenty minutes on");
  console.log(`  Rose, before the end: ${await text(d.p.locator("[data-watch-top]"))} at ${await text(d.p.locator("[data-watch-clock]"))}`);
  if ((await until(d.p.locator('[data-poll="best"]'), 90_000)) === null) {
    await d.shot("phones-x-no-end", 0);
    const kept = await d.p.evaluate(() => Object.entries(localStorage).filter(([k]) => /^gys-(polls|watch)/.test(k)));
    ok(false, "the last comes to Rose", JSON.stringify([kept, d.read.last?.polls]));
  }
  await c.p.waitForTimeout(6000);
  ok(!(await c.card.count()) && !(await c.p.locator("[data-poll-line]").count()), "two put away, and the last comes to Rose and not to Sam: no card, no line", await text(c.p.locator("[data-poll-line]").first()));
  await c.p.locator("[data-watch-clock]").click();
  await c.p.locator('[data-watch-nudge="end"]').click();
  await c.p.locator("[data-watch-end]").waitFor();
  await c.p.waitForTimeout(1500);
  ok(!(await c.card.count()), "nor on the page at its end");
  await c.close();
  await d.close();
}

async function together() {
  const w = await up({ n: 2, episode: 12, minutes: 90, into: 65.0 });
  await shift(w, 65.0);
  const plan = async () => {
    await pool.query("DELETE FROM watch_plans WHERE season_id = $1", [w.season]);
    const { id } = await one("INSERT INTO watch_plans (couch_id, season_id, episode, how, starts_at, created_by) SELECT $1, $2, $3, 'live', air_at, $4 FROM season_episodes WHERE season_id = $2 AND number = $3 RETURNING id", [w.couch, w.season, w.episode, w.users[0].id]);
    for (const u of w.users) await pool.query("INSERT INTO watch_plan_people (plan_id, user_id, answer, answered_at) VALUES ($1, $2, 'in', now())", [id, u.id]);
    return id;
  };
  const go = async (x, id) => {
    await x.p.goto("about:blank");
    await x.p.goto(`${BASE}/show/${w.season}/tonight?page=watch&ep=${w.episode}&plan=${id}`, { waitUntil: "load", timeout: 180_000 });
    const join = x.p.locator('[data-start="together-live"]');
    await join.or(x.p.locator("[data-watch-say]")).first().waitFor({ timeout: 120_000 });
    if (await join.count()) await join.click();
    await x.p.locator("[data-watch-say]").waitFor();
  };
  const [a, b] = [await phone(w), await phone(w, [W, H], 1)];
  let id = await plan();
  await go(a, id);
  await go(b, id);
  ok(/Together/.test(await text(a.p.locator("[data-watch-top]"))), "a night planned with the couch, on one clock", await text(a.p.locator("[data-watch-top]")));
  await Promise.all([a, b].map((x) => x.card.waitFor({ timeout: 120_000 }).catch(() => {})));
  ok((await a.card.count()) === 1 && (await b.card.count()) === 1, "the poll's on both");
  if (await a.card.count()) {
    await a.shot("together-1", 300);
    await tapped(a, 1);
    await a.p.waitForTimeout(4500);
    ok(b.polls("home")?.given == null, "nothing of Sam's on Rose's till she's said");
    await tapped(b, 1);
    ok((await until(face(b, w.users[0]), 6000)) !== null, "and then it's there");
    const line = await until(a.p.locator("[data-poll-words]", { hasText: "both" }).or(a.p.locator("[data-poll-line-says]", { hasText: "both" })), 9000);
    ok(line !== null, `Sam hears in ${line} s`);
  }
  // One that comes due with the clock stopped for everybody by an advert.
  await shift(w, 86.9);
  id = await plan();
  await go(a, id);
  await go(b, id);
  await a.p.locator("[data-watch-ad], [data-watch-pause]").first().waitFor();
  await a.p.locator("[data-watch-clock]").click();
  await a.p.waitForTimeout(500);
  await a.shot("together-2-clock", 100);
  await a.p.keyboard.press("Escape");
  await a.p.waitForTimeout(500);
  await a.p.locator("[data-watch-ad], [data-watch-pause]").first().click();
  await b.p.waitForTimeout(4500);
  console.log(`  Rose's phone: ${await text(b.p.locator("[data-watch-top]"))}; ${await text(b.p.locator("[data-watch-together-bar]"))}`);
  const came = await Promise.all([a, b].map((x) => until(x.card, 120_000)));
  ok(came.every((s) => s !== null) && /right call/i.test(await text(a.card)), "stopped for the adverts, the one that comes due then is asked on both", came.join());
  await b.shot("together-3-stopped", 300);
  // On again, and the end's is due by the airing's clock on both: whoever tapped Pause isn't behind for it.
  for (const x of [a, b]) if (await x.card.count()) await tapped(x, 0);
  await b.p.locator("[data-watch-resume-all]").click();
  const after = await Promise.all([a, b].map((x) => until(x.p.locator('[data-poll="best"]'), 170_000)));
  ok(after.every((s) => s !== null) && Math.abs(after[0] - after[1]) < 5, "on again, and the last is on both at the same time", after.join());
  for (const [who, x] of [["Sam", a], ["Rose", b]]) {
    const said = [...new Set(x.b.errors)].filter((e) => !/favicon/.test(e));
    ok(!said.length, `${who}'s page complained of nothing`, said.slice(0, 3).join(" | "));
  }
  await a.close();
  await b.close();
}

async function small() {
  const blocks = require("../../src/lib/game/formats/library/below-deck.rulebook.json");
  const w = await up({ n: 5, episode: 13, minutes: 60, into: 17.8, crew: CREW, blocks: blocks.blocks ?? blocks });
  const x = await phone(w, [360, 640], 0, "reduce");
  await talk(w, 12 * MIN);
  await x.into();
  for (const [i, into] of [[0, 17.8], [1, 37.0]]) {
    if (i) {
      await air(w, into);
      await x.again();
    }
    await x.card.waitFor({ timeout: 90_000 });
    const f = await fits(x.p);
    ok(f.wide && !f.out && f.under >= 60, `360 with less motion: ${await text(x.p.locator("[data-poll-ask]"))}`, JSON.stringify(f));
    const key = await x.card.getAttribute("data-poll");
    const keys = await x.p.locator("[data-poll-answer]").evaluateAll((els) => els.map((e) => e.dataset.pollAnswer));
    for (const [k, u] of w.users.slice(1).entries()) await says(w, u, key, keys[[0, 1, 0, 1][k] % keys.length]);
    await x.shot(`small-${i * 2 + 1}`, 200);
    await tapped(x, 0);
    await x.p.locator('[data-poll-stage="sum"]').waitFor();
    // Nothing's still on its way: with less motion they're where they end up.
    const moving = await x.p.evaluate(() => document.querySelector("[data-poll]").getAnimations({ subtree: true }).filter((a) => a.playState === "running" && (a.effect?.getKeyframes() ?? []).some((k) => k.transform && k.transform !== "none")).length);
    ok(!moving, "nobody hops across", moving);
    await x.shot(`small-${i * 2 + 2}`, 500);
  }
  await air(w, 59.6);
  await x.again();
  await x.card.waitFor({ timeout: 90_000 });
  for (const [k, u] of w.users.slice(1).entries()) await says(w, u, "give", ["7", "10", "6", "7"][k]);
  await tapped(x, 7);
  await x.p.locator('[data-poll-stage="sum"]').waitFor();
  const f = await fits(x.p);
  ok(f.wide && !f.out && f.under >= 60, "360 with less motion: the number", JSON.stringify(f));
  await x.shot("small-5", 500);
  await x.close();
}

async function full() {
  const w = await up({ n: 3, episode: 2, minutes: 90, into: 65.5 });
  for (const [name, size] of [["full-1", [W, H]], ["full-2-small", [360, 640]]]) {
    const x = await phone(w, size);
    await talk(w, 40 * MIN);
    await x.into();
    await x.card.waitFor({ timeout: 90_000 }).catch(() => {});
    const f = await fits(x.p);
    ok(f.wide && !f.out && f.under >= 60, `${name}: ${await x.p.locator("[data-poll-answer]").count()} of them in sight at ${size.join(" x ")}`, JSON.stringify(f));
    await x.shot(name);
    await x.close();
    await air(w, 65.5);
  }
}

// (check-talk-list.js makes its night with these too.)
module.exports = { pool, up, down, says, PASS };

if (require.main === module) (async () => {
  try {
    if (PARTS.includes("vote")) await vote(5, "vote", true);
    if (PARTS.includes("twelve")) await vote(12, "twelve");
    if (PARTS.includes("two")) await vote(2, "two");
    if (PARTS.includes("alone")) await vote(1, "alone");
    if (PARTS.includes("crew")) await crew();
    if (PARTS.includes("late")) await late();
    if (PARTS.includes("call")) await call();
    if (PARTS.includes("phones")) await phones();
    if (PARTS.includes("together")) await together();
    if (PARTS.includes("small")) await small();
    if (PARTS.includes("full")) await full();
  } catch (e) {
    bad++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
  }
  if (!args.includes("--keep")) await down();
  await pool.end();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
