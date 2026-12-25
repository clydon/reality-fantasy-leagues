/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: the installed app closed by the phone in the middle of a game or an episode, and opened again from its icon (BACKLOG 955; src/lib/resume-page.ts,
// src/new/last-page.tsx). Each phone's page is closed for real, and one of them crashed, with no word to it; the next opens at the start address, as the icon does,
// on the same phone's storage. A recorded game is played as if it's on (sport-live-fixture.js):
//   1  live: back on the game two hours later, on Home's own address, never a frame of Home on the way
//   2  on a clock of one's own, and 20 minutes behind: back at that moment, run on by the time away; no frame says a score they hadn't got to
//   3  an episode's watch along: its clock run on, nothing asked first
//   4  the way out is Home: the phone's Back, or its x; and nobody's taken back to what they closed, or went to Home from
//   5  a push that opens Home opens Home
//   6  once you've had its end it's a page like any other: Home after 20 minutes
//   7  what was in your hands: half a line typed, a door's look and how far down it, how far back you'd read the talk; and gone once it's left on purpose
//   8  drawn from the phone's own copy, with ESPN's answer still to come, at your own moment of it
//   9  a night together: in again with everybody, where they are, nothing to tap; and Back out of it isn't gone back to
//
//   BASE=http://127.0.0.1:3158 node scripts/dev-test/check-watch-reopened.js [--out=<dir>] [--keep]
//        [--only=1,7]   those parts alone (4 and 5 go with 1; `shows`, the episode's)
// With nothing answering there, it puts page-here.js --installed --kept up itself, and down again; or `next dev`, or a package on this checkout's database.
// Needs this checkout's own local database (.env.local); new-fixture.js's couch is made on it and taken away after.
//
// On a package, which is what a phone has (Next's own router, the layouts, the app's files a piece at a time) and takes no stand-in for ESPN: a real game's
// answer recorded whole, handed to the phone as of a moment of it, on a couch that's there already (the fixtures', on a database of its own):
//   AUTH_DATABASE_URL=<its database> BASE=http://localhost:3151 node scripts/dev-test/check-watch-reopened.js --recorded=<summary.json> --league=football/nfl --event=<id>
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { atRest, words } = require("./page-at-rest");
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = arg("out", ".ui-atlas/watch-reopened");
fs.mkdirSync(OUT, { recursive: true });
const [MIN, HOUR, KEY] = [60_000, 3_600_000, "gys.lastPage"];
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more ? `  (${String(more).replace(/\s+/g, " ").slice(0, 260)})` : ""}`));

/** What's on the screen from the first moment, each time it changes: [ms, covered (the name on it) or null, the watch along's words or null, the page's]. */
const WATCHED = () => {
  Object.defineProperty(navigator, "standalone", { get: () => true });
  const seen = (window.__seen = []);
  const from = performance.timeOrigin;
  let last = "";
  const look = () => {
    const d = document.documentElement;
    const cover = d.dataset.reopening ?? (d.style.visibility === "hidden" ? "" : null);
    const layer = cover === null ? document.querySelector("[data-watch-along]") : null;
    const words = (e) => (e?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
    const now = [cover, layer ? words(layer) : null, cover === null && !layer ? words(document.body) : ""];
    const key = JSON.stringify(now);
    if (key === last) return;
    last = key;
    seen.push([Math.round(Date.now() - from), ...now]);
  };
  setInterval(look, 25);
};

/** A server at BASE: the one that's there, or page-here.js, whose stop is answered. */
async function server() {
  const up = () => fetch(`${BASE}/api/me`).then((r) => r.status > 0, () => false);
  if (await up()) return () => {};
  const kid = require("child_process").spawn(process.execPath, [path.join(__dirname, "page-here.js"), "--installed", "--kept", `--port=${new URL(BASE).port}`], { stdio: ["ignore", "ignore", "inherit"], windowsHide: true });
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 1000));
  return () => kid.kill();
}

/** A recorded answer played as if it's on, for a server that takes no stand-in: the phone's own asks are answered here. */
async function recorded(pool) {
  const { asOf, bounds, replayClock } = require("./espn-replay");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const [league, event] = [arg("league"), arg("event")];
  const sport = jiti("../../src/lib/sports/index.ts").sportOf(league);
  const s = JSON.parse(fs.readFileSync(arg("recorded"), "utf8"));
  const b = bounds(s, sport);
  const replay = replayClock({ from: b.first + 95 * MIN, speed: 1 });
  const side = (at) => ({ id: String(s.header.competitions[0].competitors.find((c) => c.homeAway === at).team.id) });
  const [home, away] = [side("home"), side("away")];
  const couch = (await pool.query(`SELECT m.couch_id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE u.username = $1 LIMIT 1`, [fixture.username("alex")])).rows[0]?.couch_id;
  return { league, event, home, away, couchId: couch, first: b.first, replay, headers: undefined, answer: () => asOf(s, replay.at(), { sport }), stateAt: (at) => sport.reduce(sport.timeline(asOf(s, at, { sport })), at, [home.id, away.id]) };
}

(async () => {
  const stop = await server();
  process.on("exit", stop);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const ONLY = arg("only").split(",").filter(Boolean);
  const part = (n) => !ONLY.length || ONLY.includes(String(n));
  const only = (k) => k === "shows" || (!args.includes("--shows") && (!ONLY.length || ONLY.some((n) => n !== "3" && n !== "9")));
  let w = null;
  const phones = [];
  try {
    w = arg("recorded") ? await recorded(pool) : only("game") ? await live.up(pool, { into: 95 }) : { ...(await fixture.up(pool)), headers: undefined };
    const phone = async (who) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 412, height: 760, worker: false, headers: w.headers });
      const context = b.page.context();
      await context.addInitScript(WATCHED);
      if (w.answer) await context.route(/\/summary\?event=/, (r) => r.fulfill({ json: w.answer() }));
      await b.page.close();
      phones.push(b);
      const p = { who, context, page: null, errors: b.errors };
      p.shot = (name) => p.page.screenshot({ path: path.join(OUT, `${name}.png`) }).catch(() => {});
      p.at = () => { const u = new URL(p.page.url()); return u.pathname + u.search + u.hash; };
      /** The app's icon: a page of its own at the start address. `later`: how long ago it was left. */
      p.launch = async (address = "/home", later = 0) => {
        if (p.page) {
          await p.page.close().catch(() => {});
          p.page = null;
        }
        p.page = await context.newPage();
        p.page.setDefaultTimeout(30_000);
        if (later) await p.page.addInitScript(([k, ms]) => { if (sessionStorage.getItem("gys.launched")) return; const v = JSON.parse(localStorage.getItem(k) ?? "null"); if (v) localStorage.setItem(k, JSON.stringify({ ...v, at: v.at - ms })); }, [KEY, later]);
        await p.page.goto(`${BASE}${address}`, { waitUntil: "domcontentloaded" });
        await p.page.waitForTimeout(3500);
        return p.page.evaluate(() => window.__seen);
      };
      /** The phone runs out of room for it: gone, with no word to the page. */
      p.crash = async () => {
        const c = await context.newCDPSession(p.page);
        await Promise.race([c.send("Page.crash").catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
        await p.page.close().catch(() => {});
        p.page = null;
      };
      p.kept = () => p.page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
      return p;
    };
    const homeSeen = (seen) => seen.filter((s) => s[1] === null && s[2] === null && s[3]);
    const first = (seen) => seen.find((s) => s[2] !== null)?.[0] ?? null;

    if (only("game")) {
      const l = encodeURIComponent(w.league);
      const GAME = `/home?page=live&league=${l}&event=${w.event}`;
      const room = `/league/${w.league}/games?page=live&league=${l}&event=${w.event}`;
      const sides = [w.away.id, w.home.id];
      const scoreAt = (at) => ((s) => sides.map((id) => s[id] ?? 0))(w.stateAt(at).score);
      const at = () => w.replay.at();
      const nums = (words) => (/^\D{0,12}(\d+)\D+?(\d+)\b/.exec(words ?? "") ?? []).slice(1).map(Number);

      let seen;
      // 1. Live.
      if (part(1)) {
      const alex = await phone("alex");
      await alex.launch(room);
      const ask = alex.page.locator('[data-watch-other="live"]');
      if (await ask.count()) await ask.click();
      await alex.page.locator("[data-watch-show]").click({ timeout: 2500 }).catch(() => {});
      await alex.page.locator("[data-sport-clock]").waitFor();
      await alex.page.waitForTimeout(2500);
      const rest = await atRest(alex.page, 12);
      ok(!rest.moving.some((m) => m.startsWith("DRAWS")), "a game's watch along rests: nothing on it is drawn again every frame", `${words(rest)}; ${rest.moving.join("; ") || "nothing moves"}`);
      const kept = await alex.kept();
      ok(kept?.path === GAME && kept.on?.until > Date.now() + 30 * MIN && / at /.test(kept.on.name), "live: the page kept is the game over Home, till when, and its name", JSON.stringify(kept));
      await alex.shot("1-live-before");
      await alex.crash();
      seen = await alex.launch("/home", 2 * HOUR);
      ok(alex.at() === GAME, "crashed, and opened from its icon two hours later: on the game", alex.at());
      ok(!homeSeen(seen).length, "with never a frame of Home on the way", JSON.stringify(homeSeen(seen)[0] ?? ""));
      const drew = seen.find((s) => s[1] !== null || s[2] || s[3]);
      ok(drew?.[1] === kept.on.name, "and its name from the first", `${JSON.stringify(drew)}; the game itself after ${first(seen)} ms`);
      ok(/Live/.test(seen.at(-1)[2] ?? "") && !(await alex.page.locator('[data-watch-other="live"]').count()), "live still, nothing asked", (seen.at(-1)[2] ?? "").slice(0, 90));
      await alex.shot("1-live-after");
      // (What's there till it's drawn, to look at: here it's too quick to catch.)
      await alex.page.evaluate((n) => void (document.documentElement.dataset.reopening = n), kept.on.name);
      await alex.shot("1-cover");
      await alex.page.evaluate(() => void delete document.documentElement.dataset.reopening);

      // 4. The way out: Back, then its x; and it isn't gone back to.
      await alex.page.evaluate(() => history.back());
      await alex.page.waitForTimeout(1500);
      ok(alex.at() === "/home" && !(await alex.page.locator("[data-watch-along]").count()), "the phone's Back: Home", alex.at());
      seen = await alex.launch("/home");
      ok(alex.at() === "/home", "left by Back, the icon opens Home", alex.at());
      await alex.launch(room);
      await alex.page.locator("[data-sport-clock]").waitFor();
      await alex.launch("/home");
      ok(alex.at() === GAME, "on it again, closed again: back on it", alex.at());
      await alex.page.locator('[data-watch-along] button[aria-label^="Close"], [data-watch-along] [data-sport-close], [data-watch-along] button').first().click();
      await alex.page.waitForTimeout(1200);
      ok(alex.at() === "/home", "its x: Home", alex.at());
      await alex.launch("/home");
      ok(alex.at() === "/home", "left by its x, the icon opens Home", alex.at());

      // 5. A push that opens Home.
      await alex.launch(room);
      await alex.page.locator("[data-sport-clock]").waitFor();
      await alex.page.waitForTimeout(800);
      await alex.launch("/home#push");
      ok(alex.at() === "/home", "a push that opens Home, with the game still on: Home, and nothing left on its address", alex.at());

      }

      // 2. On a clock of one's own, and 20 minutes behind it.
      for (const [who, behind, what] of !part(2) ? [] : [["riley", 4 * MIN, "4 minutes behind, on a clock of their own"], ["jordan", 20 * MIN, "20 minutes behind"]]) {
        const p = await phone(who);
        await p.launch("/home");
        await p.page.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${w.league}:${w.event}`, { mode: "synced", at: at() - behind, wall: Date.now(), running: true }]);
        await p.launch(room);
        await p.page.locator("[data-sport-clock]").waitFor();
        await p.page.waitForTimeout(2500);
        const before = nums(await p.page.locator("[data-watch-along]").innerText());
        const away = Date.now();
        await p.shot(`2-${who}-before`);
        seen = await p.launch("/home", HOUR);
        ok(p.at() === GAME && !homeSeen(seen).length, `${what}: back on the game, never a frame of Home`, `${p.at()}; after ${first(seen)} ms`);
        const [mine, theirs] = [scoreAt(at() - behind), scoreAt(at())];
        const said = seen.filter((s) => s[2]).map((s) => nums(s[2])).filter((n) => n.length === 2);
        ok(said.length && said.every((n) => n.join() === before.join() || n.join() === mine.join()), "every score on the way was theirs", `theirs ${mine.join("-")}, live ${theirs.join("-")}, said ${[...new Set(said.map((n) => n.join("-")))].join(" ")}; away ${Math.round((Date.now() - away) / 1000)} s`);
        await p.shot(`2-${who}-after`);
      }

      // 7. In your hands, and how far back you'd read; crashed, so nobody's had a word.
      if (part(7)) {
      const riley = await phone("riley");
      await riley.launch("/home");
      await riley.page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ mode: "live" })), `gys-sport-clock:${w.league}:${w.event}`);
      await riley.launch(room);
      await riley.page.locator("[data-sport-clock]").waitFor();
      await riley.page.evaluate(async ([league, couch, event, from]) => {
        for (let i = 0; i < 24; i++) await fetch(`/api/sports/league/chat?league=${encodeURIComponent(league)}&couch=${couch}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `Line ${i + 1} of the talk`, event, eventAt: null, eventName: "Cardinals at 49ers", moment: from + i * 60_000 }) });
      }, [w.league, w.couchId, w.event, w.first]);
      await riley.launch(room);
      const list = riley.page.locator("[data-sport-chat]");
      await riley.page.locator("text=Line 24 of the talk").waitFor();
      const said = await riley.page.locator("[data-sport-chat] [data-talk-person]").count();
      ok(said >= 20, "a talk long enough to read back in", said);
      const box = await list.boundingBox();
      await riley.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await riley.page.mouse.wheel(0, -700);
      await riley.page.waitForTimeout(700);
      // (Where a line stands on the phone: the first one wholly in view, or the one asked about.)
      const top = (line = "") => riley.page.evaluate((line) => { const el = document.querySelector("[data-sport-chat]"); const b = el.getBoundingClientRect(); const said = (x) => x.innerText.replace(/\s+/g, " "); const r = [...el.querySelectorAll("[data-talk-person]")].find((x) => (line ? said(x) === line : x.getBoundingClientRect().top >= b.top - 2)); return r ? [said(r), Math.round(r.getBoundingClientRect().top)] : null; }, line);
      const wasAt = await top();
      await riley.page.locator("[data-sport-chat-input]").fill("Here we g");
      await riley.page.waitForTimeout(600);
      await riley.shot("7-hands-before");
      await riley.crash();
      await riley.launch("/home", HOUR);
      const nowAt = await top(wasAt[0]);
      ok(nowAt && Math.abs(wasAt[1] - nowAt[1]) < 6 && !/Line 24/.test(nowAt[0]), "how far back you'd read", `${JSON.stringify(wasAt)}, now ${JSON.stringify(nowAt)}`);
      ok((await riley.page.locator("[data-sport-chat-input]").inputValue()) === "Here we g", "the line half typed", await riley.page.locator("[data-sport-chat-input]").inputValue());
      await riley.shot("7-hands-after");
      const door = () => riley.page.locator('[data-sport-door="stats"]');
      await door().click();
      await riley.page.waitForTimeout(1500);
      await riley.page.evaluate(() => document.querySelector("[data-live-top]")?.scrollTo({ top: 260 }));
      await riley.page.waitForTimeout(700);
      // (Where the look's first part stands on the phone, whatever the pinned overview's height over it.)
      const down = () => riley.page.evaluate(() => Math.round(document.querySelector("[data-live-top] [data-wa-part]")?.getBoundingClientRect().top ?? NaN));
      const deep = await down();
      await riley.shot("7-look-before");
      await riley.crash();
      await riley.launch("/home", HOUR);
      ok((await door().getAttribute("aria-expanded")) === "true" && Math.abs((await down()) - deep) < 4, "the look that was open, as far down as it was", `${deep}, now ${await down()}`);
      await riley.shot("7-look-after");
      await riley.page.evaluate(() => history.back());
      await riley.page.waitForTimeout(1200);
      await riley.launch(room);
      await riley.page.locator("[data-sport-chat-input]").waitFor();
      ok(!(await riley.page.locator("[data-sport-chat-input]").inputValue()) && (await door().getAttribute("aria-expanded")) !== "true", "left on purpose, it isn't kept for the next time");

      }

      // 8. ESPN's answer held back: drawn all the same.
      if (part(8)) {
      const jordan = await phone("jordan");
      await jordan.launch("/home");
      await jordan.page.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${w.league}:${w.event}`, { mode: "synced", at: at() - 20 * MIN, wall: Date.now(), running: true }]);
      await jordan.launch(room);
      await jordan.page.locator("[data-sport-clock]").waitFor();
      await jordan.page.waitForTimeout(6500);
      let asked = 0;
      const slowly = async (r) => (asked++, await new Promise((x) => setTimeout(x, 6000)), (w.answer ? r.fulfill({ json: w.answer() }) : r.continue()).catch(() => {}));
      await jordan.context.route(/\/summary\?event=/, slowly);
      seen = await jordan.launch("/home", HOUR);
      const drawn = seen.find((s) => s[2] && nums(s[2]).length === 2);
      ok(drawn && nums(drawn[2]).join() === scoreAt(at() - 20 * MIN).join(), "20 minutes behind, with ESPN's answer still to come: the game's there, at their own moment of it", `after ${drawn?.[0]} ms, ${drawn?.[2]?.slice(0, 60)}; asked ${asked}`);
      await jordan.context.unroute(/\/summary\?event=/, slowly);

      }

      // 6. Its end had.
      if (part(6)) {
      w.replay.set(Infinity);
      const sam = await phone("sam");
      await sam.launch("/home");
      await sam.page.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${w.league}:${w.event}`, { mode: "live" }]);
      await sam.launch(room);
      await sam.page.locator("[data-sport-clock]").waitFor();
      await sam.page.waitForTimeout(6000);
      const over = await sam.kept();
      ok(over?.path === GAME && !over.on, "over, live: nothing says it's still on", JSON.stringify(over));
      await sam.launch("/home", HOUR);
      ok(sam.at() === "/home", "an hour later the icon opens Home", sam.at());
      }
    }

    // 3. An episode.
    if (part(3)) {
    const season = w.fx?.seasonId ?? w.showSeasonId ?? (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor' ORDER BY ss.season_number DESC LIMIT 1")).rows[0].id;
    const casey = await phone(only("game") ? "riley" : "alex");
    const EP = `/show/${season}/tonight?page=watch&ep=5`;
    await casey.launch(EP);
    await casey.page.locator("[data-watch-along]").waitFor();
    await casey.shot("3-episode-start");
    const start = casey.page.locator("[data-watch-along] button").filter({ hasText: /Start|Press play|From the start|Carry on|Go live|Play/i }).first();
    await start.click().catch(() => {});
    await casey.page.waitForTimeout(6000);
    await casey.shot("3-episode-on");
    const clock = () => casey.page.evaluate(() => (/\b(\d+:\d\d(?::\d\d)?)\b/.exec(document.querySelector("[data-watch-along]")?.innerText ?? "") ?? [])[1] ?? null);
    const [was, k3] = [await clock(), await casey.kept()];
    ok(k3?.path === EP && k3.on?.until > Date.now() + 5 * MIN, "an episode: the page kept, till when, and its name", JSON.stringify(k3));
    let seen3 = await casey.launch("/home", HOUR);
    ok(casey.at() === EP && !homeSeen(seen3).length, "opened from the icon an hour later: on the episode, never a frame of another page", `${casey.at()}; after ${first(seen3)} ms; ${JSON.stringify(homeSeen(seen3)[0] ?? "").slice(0, 120)}`);
    const secs = (x) => (x ?? "").split(":").reduce((a, b) => a * 60 + Number(b), 0);
    ok(secs(await clock()) >= secs(was) && !(await start.isVisible().catch(() => false)), "its clock run on, nothing asked", `${was}, now ${await clock()}`);
    await casey.shot("3-episode-after");
    // Left open for an evening: nothing on it that's drawn again every frame (page-at-rest.js).
    const rest = await atRest(casey.page, 12);
    ok(!rest.moving.some((m) => m.startsWith("DRAWS")), "and it rests", `${words(rest)}; ${rest.moving.join("; ") || "nothing moves"}`);
    await casey.page.evaluate(() => history.back());
    await casey.page.waitForTimeout(2000);
    ok(casey.at() === "/home", "the phone's Back from it: Home", casey.at());
    }

    // 9. A night together.
    if (part(9)) {
      const { rows: [night] } = await pool.query(
        `SELECT m.couch_id, f.season_id, max(CASE WHEN u.username = $2 THEN u.id END) AS riley
           FROM couch_members m JOIN "user" u ON u.id = m.user_id JOIN show_follows f ON f.user_id = u.id JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
          WHERE s.slug = 'zt-nd-survivor' AND u.username = ANY($1::text[]) GROUP BY 1, 2 HAVING count(DISTINCT u.id) = 2
          ORDER BY (SELECT count(*) FROM couch_members x WHERE x.couch_id = m.couch_id) DESC LIMIT 1`,
        [[fixture.username("alex"), fixture.username("riley")], fixture.username("riley")]
      );
      const [a, r] = [await phone("alex"), await phone("riley")];
      await a.launch("/home");
      const plan = await a.page.evaluate(async ([season, couch, riley]) => {
        const x = await fetch(`/api/seasons/${season}/plans?couch=${couch}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ episode: 4, how: "start", startsAt: new Date(Date.now() + 5 * 60_000).toISOString(), invite: [riley] }) });
        return x.json();
      }, [night.season_id, night.couch_id, night.riley]);
      const id = plan.plan?.id;
      if (!id) throw new Error(`no night together: ${JSON.stringify(plan).slice(0, 200)}`);
      const NIGHT = `/show/${night.season_id}/tonight?page=watch&ep=4&plan=${id}`;
      try {
        await a.launch(NIGHT);
        await r.launch(NIGHT);
        for (const p of [a, r]) await p.page.locator("[data-together-start='ready']").waitFor();
        await a.page.locator('[data-start="together-start"]').click();
        for (const p of [a, r]) await p.page.waitForFunction(() => !document.querySelector("[data-together-start]") && !document.querySelector("[data-watch-countdown]"));
        await r.page.waitForTimeout(3000);
        const clock = (p) => p.page.evaluate(() => ((/\b(\d+:\d\d(?::\d\d)?)\b/.exec(document.querySelector("[data-watch-along]")?.innerText ?? "") ?? [])[1] ?? "").split(":").reduce((x, y) => x * 60 + Number(y), 0));
        await r.shot("9-together-before");
        await r.crash();
        // (Ten minutes gone, as the couch has it: no beat from them since.)
        await pool.query(`UPDATE watch_session_people p SET seen_at = now() - interval '10 minutes' FROM watch_sessions s WHERE s.id = p.session_id AND s.plan_id = $1 AND p.user_id = $2`, [id, night.riley]);
        const seen9 = await r.launch("/home", HOUR);
        const starts = seen9.filter((s) => s[2] && /Join them|From the start, on your own/.test(s[2]));
        ok(r.at() === NIGHT && !homeSeen(seen9).length && !starts.length && !(await r.page.locator("[data-together-start]").count()), "a night together: in again, never its start on the way", `${r.at()}; after ${first(seen9)} ms; ${JSON.stringify(starts[0] ?? "").slice(0, 160)}`);
        const [mine, theirs] = [await clock(r), await clock(a)];
        ok(theirs > 5 && Math.abs(mine - theirs) <= 2, "where everybody is", `${mine} s in, and ${theirs}`);
        const { rows: [here] } = await pool.query(`SELECT p.left_at IS NULL AND p.seen_at > now() - interval '1 minute' AS yes FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id WHERE s.plan_id = $1 AND p.user_id = $2`, [id, night.riley]);
        ok(here?.yes, "and the couch has them as here");
        await r.shot("9-together-after");
        await r.page.evaluate(() => history.back());
        await r.page.waitForTimeout(1500);
        await r.launch("/home");
        ok(r.at() === "/home", "left by Back, the icon opens Home", r.at());
      } finally {
        await pool.query("DELETE FROM watch_plans WHERE id = $1", [id]);
      }
    }
    for (const b of phones) if (b.errors.length) ok(false, "no page errors", [...new Set(b.errors)].join(" | "));
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (!args.includes("--keep") && !arg("recorded")) await (only("game") && w ? live.down(pool, w) : fixture.down(pool)).catch((e) => console.error(e.message));
    await pool.end();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
