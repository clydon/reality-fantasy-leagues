/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what somebody sees in the seconds after they come into a watch along (notes 1199 and 1200; src/new/ui/talk.tsx): the comments there already, lines on their way while
// they're read, and words for it where there are none yet. A stand-in Reddit (fake-reddit.js) whose every answer takes --slow ms, each part with a thread of its own nobody's read.
// Every frame from the tap is looked at: how long the list stood empty, when the first comment was there, and whether anything moved under it.
//
//   show, on night-polls-look.js's made-up couch and season (zt-np-*), an episode that aired two days ago:
//   quiet    at 0:00, nothing said till 0:54 in (and each waits a minute): it says when the first one comes, and goes as it does
//   before   at 0:00, a thread put up two hours early and a pre-episode one: what was said before it, over a divider, and not a word from after
//   middle   picked up at 24:00
//   rejoin   left at 24:00 and Rejoin tapped on Tonight, the app loaded afresh
//   jump     on to 41:00 from the clock's sheet
//   friend   a friend spoke at 23:10 (theirs wait half a minute): their words stay, Reddit's folded
//   waiting  an episode on in twelve minutes: what's being said before it, and no line across it till it starts
//   lobby    the same watch along come to from a lobby, its clock started already (nothing of a couch's in it)
//   none     no thread at all · away: Reddit doesn't answer
//   game, on sport-live-fixture.js's recorded game:
//   live     come to at the half, live · behind: on your own clock, 20 minutes behind · start: at its first play
//
//   BASE=http://localhost:3077 node scripts/dev-test/check-talk-join.js <out dir> [--parts=quiet,middle,…] [--size=412x760] [--name=after] [--slow=700] [--look]
//
// --look: say what was seen and fail nothing (for a picture of how it was). Needs a server on BASE with this checkout, on the same local database as AUTH_DATABASE_URL. Everything it
// makes goes at the end. Exit 1 on a failure.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const fakeReddit = require("./fake-reddit");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/talk-join");
const PARTS = opt("parts", "quiet,before,middle,rejoin,jump,friend,lobby,none,away,waiting,live,behind,start").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const NAME = opt("name", "after");
const SLOW = Number(opt("slow", "700"));
const LOOK = args.includes("--look");
const MIN = 60_000;
const SUB = "zt_np_talk";
const EP = 9;
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const ok = (yes, what, more = "") => (yes || LOOK || bad++, console.log(`${yes ? "PASS" : LOOK ? "no  " : "FAIL"}  ${what}${more !== "" && !yes ? `  (${String(more).slice(0, 500)})` : ""}`));
const WORDS = "I had this one picked from the very first week and nobody at home believed me but look at how calm they are about all of it right now honestly what a night".split(" ");
const line = (i) => `ZT${i} ${WORDS.slice(0, 3 + ((i * 7) % 24)).join(" ")}`;

/** In the page, every frame from now: what's in the talk's list, each as it stands. */
const watch = () => {
  const log = (window.__join = []);
  const t0 = performance.now();
  const inBox = (box, x) => ((r) => r.height > 0 && r.bottom > box.top + 2 && r.top < box.bottom - 2)(x.getBoundingClientRect());
  const at = () => {
    const el = document.querySelector("[data-talk]");
    const shown = el && !document.querySelector("[data-watch-start]");
    if (shown) {
      const box = el.getBoundingClientRect();
      const all = (s) => [...el.querySelectorAll(s)].filter((x) => inBox(box, x));
      const said = all("[data-reddit-id]");
      const last = said[said.length - 1];
      log.push({ t: performance.now() - t0, said: said.length, stretch: all("[data-talk-stretch]").length, coming: all("[data-talk-coming] [data-line]").length, people: all("[data-talk-person]").length, words: all("[data-talk-wait], [data-talk-none], [data-watch-chat-empty], [data-sport-chat-empty], [data-reddit-filling]").map((x) => x.textContent.trim()).filter(Boolean).join(" | "), last: last ? [last.dataset.redditId, Math.round(last.getBoundingClientRect().bottom)] : null });
    }
    if (performance.now() - t0 < 60_000) requestAnimationFrame(at);
  };
  requestAnimationFrame(at);
};
const seen = (p) => p.evaluate(() => window.__join ?? []);
/** From the first frame of the talk: when something of it was there, when the first comment was, and how long there was nothing and no word of any coming. */
function told(log) {
  const from = log[0]?.t ?? 0;
  const first = log.find((x) => x.said || x.stretch);
  let blank = 0;
  for (let i = 1; i < log.length; i++) if (!log[i - 1].said && !log[i - 1].stretch && !log[i - 1].coming && !/first comment|no comments|no reddit|answering/i.test(log[i - 1].words)) blank += log[i].t - log[i - 1].t;
  return { first: first ? Math.round(first.t - from) : null, blank: Math.round(blank), words: [...new Set(log.map((x) => x.words))].filter(Boolean) };
}
const words = (r) => `first comment ${r.first == null ? "never" : `${r.first} ms`}, nothing there and no word of it ${r.blank} ms${r.words.length ? `, it said: ${r.words.join(" / ")}` : ""}`;

const hide = (p) =>
  p.context().addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(s);
    });
  });

async function show() {
  const night = require("./night-polls-look");
  const { sayOnNight, NIGHT } = require("./said-lines");
  const { pool } = night;
  let reddit = null;
  let b = null;
  try {
    const w = await night.up({ n: 3, episode: EP, minutes: 90, into: 2 * 1440 });
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [w.season, SUB]);
    let airAt = new Date((await pool.query("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [w.season, EP])).rows[0].air_at).getTime();
    reddit = await fakeReddit.start({ threads: [], comments: {}, upTo: () => Date.now(), slow: SLOW });
    // (Nothing said in the first 54 seconds, as on a real one; then every few.)
    const body = () => [54, 66, 204, ...Array.from({ length: 900 }, (_, i) => 240 + i * 7)].map((s, i) => ({ at: airAt + s * 1000, score: ((i * 7) % 40) + 1, body: line(i) }));
    let k = 0;
    /** A thread nobody's read: the page is asked for by one of its own (the server keeps what it found a while, so each part's has another subreddit). */
    const fresh = async (kind) => {
      const sub = `${SUB}_${++k}`;
      await pool.query("UPDATE shows SET subreddit = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [w.season, sub]);
      const id = (x) => `zt${x}${k}${Date.now().toString(36).slice(-6)}`;
      reddit.fail = () => (kind === "away" ? 503 : 0);
      if (kind === "none" || kind === "away") return;
      const main = { sub, id: id("l"), title: `The Island 1 | E${EP} | Episode Discussion`, created: airAt - (kind === "before" ? 125 : 15) * MIN };
      reddit.threads.push(main);
      reddit.comments[main.id] = body();
      if (kind !== "before") return;
      reddit.comments[main.id].unshift(...Array.from({ length: 14 }, (_, i) => ({ at: airAt - (100 - i * 7) * MIN, score: i + 1, body: `ZTown${i} ready for tonight` })));
      const pre = { sub, id: id("p"), title: `The Island 1 | E${EP} | Pre-Episode Discussion`, created: airAt - 20 * 60 * MIN, comments: 4000 };
      const leak = { sub, id: id("s"), title: `The Island 1 | E${EP} | Pre-Episode Discussion (SPOILERS, leaks)`, created: airAt - 19 * 60 * MIN, comments: 9000 };
      const guess = { sub, id: id("g"), title: `The Island 1 | E${EP} | Pre-Episode Predictions Thread`, created: airAt - 19 * 60 * MIN, comments: 9000 };
      reddit.threads.push(pre, leak, guess);
      // (Still open afterwards: what's said in it from the airtime on is never here.)
      reddit.comments[pre.id] = Array.from({ length: 60 }, (_, i) => ({ at: airAt + (i * 6 - 240) * MIN, score: 5, body: `${i * 6 - 240 >= 0 ? "ZTLATE" : "ZTpre"}${i} here we go` }));
      for (const t of [leak, guess]) reddit.comments[t.id] = Array.from({ length: 20 }, (_, i) => ({ at: airAt - (60 - i) * MIN, score: 50, body: `ZTLEAK${i}` }));
    };
    b = await open({ user: w.users[0].username, pass: night.PASS, width: W, height: H, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    p.setDefaultTimeout(60_000);
    await hide(p);
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}-${NAME}.png`) });
    const url = `${BASE}/show/${w.season}/tonight?page=watch&ep=${EP}`;
    const saved = (v) => p.evaluate(([key, x]) => (Object.keys(localStorage).filter((y) => /^gys-(watch|in-hand|talk)/.test(y)).forEach((y) => localStorage.removeItem(y)), x && localStorage.setItem(key, JSON.stringify(x))), [`gys-watch:${w.season}:${EP}`, v]);
    /** In at a time: pictures as it opens, at a second and once it's settled. */
    const come = async (part, { at = 0, wait = 500, soon = false } = {}) => {
      await p.goto(`${BASE}/show/${w.season}/cast`, { waitUntil: "load" });
      await saved(at ? { at, mode: "stream", savedAt: Date.now(), runtimeMs: 90 * MIN } : null);
      await p.goto(url, { waitUntil: "load", timeout: 180_000 });
      const go = soon ? p.locator('[data-start="soon"]') : at ? p.locator('[data-start="pick"] button[type=submit]') : p.locator('[data-start="stream"], [data-start="set"]').first();
      await go.waitFor();
      // (As long as somebody takes to find the button.)
      await p.waitForTimeout(wait);
      await p.evaluate(watch);
      await go.click();
      await p.locator("[data-talk]").waitFor();
      await p.waitForTimeout(350);
      await shot(`${part}-1-at-once`);
      await p.waitForTimeout(1300);
      await shot(`${part}-2-soon`);
      await p.waitForTimeout(7000);
      await shot(`${part}-3-settled`);
      const r = told(await seen(p));
      console.log(`      ${part}: ${words(r)}`);
      return r;
    };
    // (The first time a page is asked of a dev server it's built: not what's being looked at.)
    await fresh("quiet");
    await come("warm", { at: 24 * MIN });

    if (PARTS.includes("quiet")) {
      await fresh("quiet");
      const r = await come("quiet");
      ok(r.blank < 300, "a quiet start: never an empty list with no word of it", words(r));
      ok(r.words.some((x) => /First comment at 1:54/.test(x)), "it says the first comes at 1:54", r.words.join(" / "));
      const nudge = async (t) => {
        await p.locator("[data-watch-nudge=time]").click();
        await p.locator("[data-watch-time]").fill(t);
        await p.locator("[data-watch-time]").press("Enter");
      };
      await nudge("1:46");
      await p.waitForTimeout(3000);
      ok((await p.locator("[data-reddit-id]").count()) === 0, "eight seconds short of it, still none");
      await p.locator("[data-reddit-id]").first().waitFor({ timeout: 15_000 }).catch(() => {});
      await p.waitForTimeout(400);
      ok((await p.locator("[data-reddit-id]").count()) === 1 && (await p.locator("[data-talk-wait]").count()) === 0, "at 1:54 it's there, and the line's gone");
      await shot("quiet-4-the-first");
    }
    if (PARTS.includes("before")) {
      await fresh("before");
      const r = await come("before");
      const text = await p.locator("[data-talk]").innerText();
      ok(/ZTown13/.test(text) && /ZTpre/.test(text), "at 0:00 what was said before it, in its own thread and the pre-episode one", text.slice(-300));
      ok(!/ZTLATE|ZTLEAK/.test(text), "nothing said in that one since, nor of spoilers or predictions");
      ok((await p.locator("[data-talk-begins]").count()) === 1, "and where the episode starts");
      ok(/First comment at 1:54/.test(text), "and when its own talk begins", text.slice(-200));
      ok(r.blank < 300, "never empty", words(r));
    }
    for (const [part, at] of [["middle", 24 * MIN]]) {
      if (!PARTS.includes(part)) continue;
      await fresh(part);
      const r = await come(part, { at });
      ok(r.blank < 300 && r.first != null, "picked up at 24:00: never an empty list", words(r));
      const ns = await p.evaluate(() => [...document.querySelectorAll("[data-reddit-id]")].map((x) => Number(x.dataset.redditAt)));
      ok(ns.length >= 15 && Math.max(...ns) <= airAt + 24 * MIN + 12_000 - MIN, "and what's there is from before that, a minute short of it", `${ns.length}, ${(Math.max(...ns) - airAt) / 1000}`);
      const again = await come(`${part}-read`, { at });
      ok(again.first != null && again.first < 1000, "the same once the thread's been read: there in under a second", words(again));
    }
    if (PARTS.includes("rejoin")) {
      await fresh("middle");
      await come("rejoin-first", { at: 24 * MIN });
      await p.locator('[data-watch-along] button[aria-label="Close"]').first().click();
      await p.goto(`${BASE}/show/${w.season}/tonight`, { waitUntil: "load" });
      const back = p.locator(`[data-watch-rejoin="${EP}"]`).first();
      await back.waitFor();
      await p.waitForTimeout(1500);
      await p.evaluate(watch);
      await back.click();
      await p.locator("[data-talk]").waitFor();
      await p.waitForTimeout(250);
      await shot("rejoin-1-at-once");
      await p.waitForTimeout(5000);
      await shot("rejoin-2-settled");
      const r = told(await seen(p));
      console.log(`      rejoin: ${words(r)}`);
      ok(r.first != null && r.first < 300, "Rejoin: the comments are there as it opens", words(r));
    }
    if (PARTS.includes("jump")) {
      await fresh("middle");
      await come("jump-first", { at: 4 * MIN });
      await p.evaluate(watch);
      await p.locator("[data-watch-nudge=time]").click();
      await p.locator("[data-watch-time]").fill("41:00");
      await p.locator("[data-watch-time]").press("Enter");
      const last = () => p.evaluate(() => Math.max(...[...document.querySelectorAll("[data-reddit-id]")].map((x) => Number(x.dataset.redditAt))));
      const t = Date.now();
      while (Date.now() - t < 15_000 && (await last()) < airAt + 39.5 * MIN) await p.waitForTimeout(50);
      console.log(`      jump: the comments at 41:00 after ${Date.now() - t} ms`);
      ok((await last()) >= airAt + 39.5 * MIN, "gone on to 41:00: what's said there");
      await p.waitForTimeout(400);
      await shot("jump");
    }
    if (PARTS.includes("friend")) {
      await fresh("middle");
      await sayOnNight(pool, { seasonId: w.season, episode: EP, ms: (23 * 60 + 10) * 1000, userId: w.users[1].id, couchId: w.couch, text: "nobody here has slept", ago: "1 hour" });
      const r = await come("friend", { at: 24 * MIN });
      const d = await p.evaluate(() => ((x, y) => [x?.top >= y.top, x?.bottom <= y.bottom])([...document.querySelectorAll("[data-talk-person]")].pop()?.getBoundingClientRect(), document.querySelector("[data-talk]").getBoundingClientRect()));
      ok(d.every(Boolean), "a friend there: their words are on the screen, Reddit folded round them", d.join());
      console.log(`      friend: ${words(r)}`);
      await pool.query(`DELETE FROM chat_messages WHERE season_id = $1 AND ${NIGHT}`, [w.season]);
    }
    for (const [part, re] of [["none", /No Reddit thread/], ["away", /Reddit isn.t answering/]]) {
      if (!PARTS.includes(part)) continue;
      await fresh(part);
      const r = await come(part, { at: 24 * MIN });
      ok(re.test((await p.locator("[data-talk]").innerText()) ?? ""), part === "none" ? "no thread: it says so" : "Reddit doesn't answer: it says so", r.words.join(" / "));
      ok(r.blank < 300, "never empty", words(r));
    }
    if (PARTS.includes("lobby")) {
      await fresh("quiet");
      await saved(null);
      await p.addInitScript(watch);
      await p.goto(`${url}&lobby=00000000-0000-4000-8000-000000000000&only=1&go=1`, { waitUntil: "load", timeout: 180_000 });
      await p.locator("[data-talk]").waitFor();
      await p.waitForTimeout(5000);
      await shot("lobby");
      const r = told(await seen(p));
      ok(r.blank < 300 && r.words.some((x) => /First comment at 1:54/.test(x)), "from a lobby: the same, lines on their way and when the first comes", words(r));
    }
    if (PARTS.includes("waiting")) {
      airAt = Math.ceil((Date.now() + 12 * MIN) / MIN) * MIN;
      await pool.query("UPDATE season_episodes SET air_at = to_timestamp($3 / 1000.0) WHERE season_id = $1 AND number = $2", [w.season, EP, airAt]);
      await fresh("before");
      const r = await come("waiting", { soon: true });
      const text = await p.locator("[data-talk]").innerText();
      ok(/ZTown|ZTpre/.test(text) && !/ZTLATE|ZTLEAK|No Reddit thread/.test(text), "waiting for it to start: what's being said now", text.slice(-300));
      ok((await p.locator("[data-talk-begins]").count()) === 0 && r.blank < 300, "and nothing says it's started", words(r));
    }
    ok(!b.errors.filter((x) => !/Failed to load resource/.test(x)).length, "no page errors", b.errors.slice(0, 3).join(" | "));
  } finally {
    await b?.page.screenshot({ path: path.join(OUT, `last-${NAME}.png`) }).catch(() => {});
    await b?.close();
    await reddit?.close();
    if (!args.includes("--keep")) await night.down();
    await night.pool.end();
  }
}

/** The same Reddit at another address: to the server, one nobody's asked anything of yet. */
async function another(url) {
  const http = require("http");
  const server = http.createServer((req, res) => req.pipe(http.request(url + req.url, { method: req.method, headers: req.headers }, (r) => (res.writeHead(r.statusCode, r.headers), r.pipe(res)))));
  return { url: `http://127.0.0.1:${await require("./listen")(server)}`, close: () => server.close() };
}

async function game() {
  const { Pool } = require("pg");
  const live = require("./sport-live-fixture");
  const fixture = require("./new-fixture");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let world = null;
  try {
    // The recording's times moved so its half is now: live, what's said is there as it's said.
    const recorded = require("../../tests/fixtures/espn/nfl-401872958.json");
    const began = Math.min(...recorded.drives.previous.flatMap((d) => d.plays ?? []).map((x) => Date.parse(x.wallclock)).filter(Number.isFinite));
    const by = Date.now() + 45_000 - 95 * MIN - began;
    const moved = (x) => (typeof x === "string" ? (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(x) ? new Date(Date.parse(x) + by).toISOString() : x) : Array.isArray(x) ? x.map(moved) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v)])) : x);
    world = await live.up(pool, { into: 95, reddit: true, summary: moved(recorded) });
    world.replay.set(Date.now());
    world.reddit.slow = SLOW;
    // What was said before it: in its own thread, and in the one the subreddit puts up in the afternoon (still open once it's on).
    const own = world.reddit.threads.find((t) => t.id === "ztthread1");
    own.created = world.first - 50 * MIN;
    world.reddit.comments[own.id].unshift(...Array.from({ length: 12 }, (_, i) => ({ at: world.first - (46 - i * 3) * MIN, score: i + 1, body: `ZTown${i} let us have a clean one tonight` })));
    const pre = { sub: own.sub, id: "ztpregame1", title: own.title.replace("Game Thread", "Pregame Thread"), created: world.first - 5 * 60 * MIN, comments: 9000 };
    world.reddit.threads.push(pre);
    world.reddit.comments[pre.id] = Array.from({ length: 60 }, (_, i) => ({ at: world.first + (i * 5 - 200) * MIN, score: 4, body: `${i * 5 - 200 >= 0 ? "ZTLATE" : "ZTpre"}${i} who is out` }));
    for (const part of ["live", "behind", "start"]) {
      if (!PARTS.includes(part)) continue;
      // (Each as if nobody had read its threads: the kept copy gone.)
      await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'");
      const reddit = await another(world.reddit.url);
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: H, headers: { ...world.headers, "x-gys-reddit": reddit.url } });
      const p = b.page;
      p.setDefaultTimeout(60_000);
      await hide(p);
      const shot = (name) => p.screenshot({ path: path.join(OUT, `game-${name}-${NAME}.png`) });
      await p.goto(`${BASE}/league/${world.league}/schedule`, { waitUntil: "load", timeout: 180_000 });
      const first = world.replay.at() - 95 * MIN;
      const at = part === "behind" ? world.replay.at() - 20 * MIN : first;
      await p.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${world.league}:${world.event}`, part === "live" ? { mode: "live" } : { mode: "synced", at, wall: Date.now(), running: true }]);
      await p.addInitScript(watch);
      await p.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load", timeout: 180_000 });
      await p.locator("[data-talk]").waitFor();
      await p.waitForTimeout(250);
      await shot(`${part}-1-at-once`);
      await p.waitForTimeout(1500);
      await shot(`${part}-2-soon`);
      await p.waitForTimeout(8000);
      await shot(`${part}-3-settled`);
      const r = told(await seen(p));
      console.log(`      game, ${part}: ${words(r)}`);
      const ats = await p.evaluate(() => [...document.querySelectorAll("[data-reddit-id]")].map((x) => Number(x.dataset.redditAt)));
      const back = ats.length ? Math.round((Math.max(...ats) - Math.min(...ats)) / MIN) : 0;
      ok(r.blank < 300, `game, ${part}: never an empty list with no word of it`, words(r));
      if (part !== "start") ok(back >= 45, `game, ${part}: what was said before you came, back over the game (${back} min)`, `${ats.length} over ${back} min`);
      if (part !== "live") ok(Math.max(...ats, 0) <= at + 12_000 - MIN + 15_000, `game, ${part}: nothing from after your moment`, (Math.max(...ats) - at) / 1000);
      if (part === "start") {
        ok(ats.length >= 12, `game, start: what was said before it (${ats.length})`);
        // (Its first play is a little after the recording's first time: the line's there as that reaches them, and not before.)
        await p.locator("[data-talk-begins]").waitFor({ timeout: 100_000 }).catch(() => {});
        ok((await p.locator("[data-talk-begins]").count()) === 1, "game, start: and where it starts, under that, as it does");
        await shot("start-4-begun");
      }
      await b.close();
      reddit.close();
    }
  } finally {
    await live.down(pool, world).catch((e) => console.log("down:", e.message));
    await pool.end();
  }
}

(async () => {
  try {
    if (PARTS.some((x) => !["live", "behind", "start"].includes(x))) await show();
    if (PARTS.some((x) => ["live", "behind", "start"].includes(x))) await game();
  } catch (e) {
    bad++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
  }
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
