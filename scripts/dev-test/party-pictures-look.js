/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the party's page with a couch's own pictures of its teams on it (src/play/stand-ins/team-pictures.tsx), beside the same room on the phone of somebody
// who isn't signed in: on a local copy with a real couch and its logos. Who may have whose is check-couch-line.js's; this is what it looks like, and that nothing
// moves as they land, nothing of them goes to the room, and the signed-out phone never asks our server for a thing.
//
//   node scripts/play/build.js --rooms=http://localhost:3374 --site=http://localhost:3163 --out=.play-try
//   node scripts/dev-test/party-pictures-look.js --db=<local copy> --shots=<dir> [--dir=.play-try] [--port=3163] [--rooms=3374] [--size=412x915]
//
// No dev server: the page is served as built, and our one folder answers in this process (in-process.js). The game played is the one that comes with the page
// (ESPN is turned away but for its players' photos), and the game of yours on it is made up here. Signs in as somebody on the couch with the most pictures, and
// the session goes when it ends. The pictures have real logos in them: they stay on this machine. Six minutes; exit 1 on a failure.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^\w+$/.test(arg("db", ""))) throw new Error("a local copy only, --db=<name>");
url.pathname = `/${arg("db", "")}`;
const [PORT, ROOMS] = [Number(arg("port", "3163")), Number(arg("rooms", "3374"))];
const SITE = `http://localhost:${PORT}`;
Object.assign(process.env, { AUTH_DATABASE_URL: url.toString(), BETTER_AUTH_URL: SITE });
const { Pool } = require("pg");
const { launch } = require("./browser");
const { rooms, wait } = require("./room-stage");
const { serve } = require("../play/serve");
const a = require("./in-process").app({ whole: true });
const SHOTS = path.resolve(arg("shots", ".ui-atlas/party-pictures"));
const [width, height] = arg("size", "412x915").split("x").map(Number);
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const ok = (cond, what, more) => {
  if (!cond) failed++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${cond || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 700)})`}`);
};
/** A game of yours on it, as src/lib/server/party-games.ts has one: a couch's Pick'em, the case that was cut off (2026-12-26). */
const LINE = { id: "l1", couch: "Couch Crew", name: "Pick'em · Week 16", place: null, points: null, people: [], pick: "Las Vegas Raiders", table: [], href: "/home" };
const LONG = { ...LINE, couch: "The Thursday Night Football Family", name: "Rose, Kim and Dev's Weekly Lineup", place: "Tied 12th", points: "1,204.5", pick: null };
/** A day of games, with no score in it. */
const board = () => {
  const t = (id, abbreviation, name, color) => ({ id, abbreviation, name, color });
  const at = (m) => new Date(Date.now() + m * 60_000).toISOString();
  const game = (id, mins, period, away, home) => ({ id, date: at(mins), competitions: [{ status: { period, clock: 600, type: { name: period ? "STATUS_IN_PROGRESS" : "STATUS_SCHEDULED", state: period ? "in" : "pre", completed: false } }, broadcasts: [{ names: ["CBS"] }], competitors: [{ homeAway: "away", team: away }, { homeAway: "home", team: home }] }] });
  return { season: { year: 2026, type: 2 }, week: { number: 16 }, leagues: [{ calendar: [] }], events: [game("499900001", -50, 2, t("4", "CIN", "Bengals", "fb4f14"), t("11", "IND", "Colts", "003b75")), game("499900002", 120, 0, t("27", "TB", "Buccaneers", "bd1c36"), t("28", "WSH", "Commanders", "5a1414")), game("499900003", 125, 0, t("12", "KC", "Chiefs", "e31837"), t("33", "BAL", "Ravens", "29126f")), game("499900004", 300, 0, t("9", "GB", "Packers", "204e32"), t("3", "CHI", "Bears", "0b1c3a"))] };
};

(async () => {
  const pool = new Pool({ connectionString: url.toString(), max: 2 });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  const closers = [];
  const tokens = [];
  try {
    const page = await serve({ port: 0, dir: path.resolve(arg("dir", ".play-try")), rooms: true });
    closers.push(() => page.close());
    const inner = new URL(page.url).port;
    let line = LINE;
    /** How long our server takes over the pictures: a slow signal. */
    let slow = 0;
    const front = http.createServer(async (req, res) => {
      const at = new URL(req.url, SITE);
      if (at.pathname === "/api/party/games") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ games: [line] }));
      if (at.pathname.startsWith("/api/party/pictures")) {
        await wait(slow);
        const r = await a.ask(req.method, req.url, undefined, Object.fromEntries(["cookie", "x-gys-as"].flatMap((k) => (req.headers[k] ? [[k, req.headers[k]]] : []))));
        return res.writeHead(r.status, { "content-type": "application/json", "cache-control": r.headers.get("cache-control") ?? "" }).end(r.text);
      }
      if (at.pathname.startsWith("/api/")) return res.writeHead(404).end("{}");
      http.request({ host: "localhost", port: inner, path: req.url, headers: req.headers }, (x) => (res.writeHead(x.statusCode, x.headers), x.pipe(res))).on("error", () => res.end()).end();
    });
    await new Promise((y) => front.listen(PORT, y));
    closers.push(() => new Promise((y) => (front.closeAllConnections(), front.close(y))));
    const r = await rooms({ port: ROOMS, sites: [SITE], vars: { LOBBIES: "yes" } });
    closers.push(() => r.close(true));
    const browser = await launch();
    closers.push(() => browser.close());

    const [couch] = await q("SELECT couch_id AS id FROM couch_pictures WHERE key LIKE 'team:football/nfl:%' GROUP BY 1 ORDER BY count(*) DESC LIMIT 1");
    const [me] = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 LIMIT 1", [couch.id]);
    const [none] = await q(`SELECT id FROM "user" u WHERE NOT EXISTS (SELECT 1 FROM couch_members m JOIN couch_pictures p USING (couch_id) WHERE m.user_id = u.id) AND u.approved LIMIT 1`);
    /** Somebody's phone: signed in (`as`), and whose the page thinks it is (`thinks`). */
    const phone = async ({ as = null, thinks = as, name, espn = null }) => {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      closers.push(() => context.close());
      if (as) {
        const token = crypto.randomBytes(24).toString("base64url");
        tokens.push(token);
        await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, as]);
        await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: SITE }]);
      }
      await context.route(/site(\.web)?\.api\.espn\.com/, (x) => (espn && /scoreboard/.test(x.request().url()) ? x.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(espn()) }) : x.abort()));
      const p = await context.newPage();
      const s = { p, api: [], frames: [], errors: [] };
      p.on("pageerror", (e) => s.errors.push(String(e)));
      p.on("console", (m) => /Content Security|Hydration/i.test(m.text()) && s.errors.push(m.text()));
      p.on("request", (x) => ((u) => u.origin === SITE && u.pathname.startsWith("/api/") && s.api.push(u.pathname + u.search))(new URL(x.url())));
      p.on("websocket", (ws) => ["framesent", "framereceived"].forEach((k) => ws.on(k, (f) => s.frames.push(String(f.payload)))));
      await p.goto(`${SITE}/play`);
      await p.evaluate(([id, n]) => (id ? localStorage.setItem("gys-play:who", JSON.stringify({ id, name: n, face: "fox.beanie.happy.smile", colour: "#5089c9" })) : localStorage.setItem("gys-play:me", JSON.stringify({ name: n, face: "owl.party.open.smile", colour: "#a76bb0" }))), [thinks, name]);
      await p.reload();
      await p.waitForSelector("[data-door]");
      return s;
    };
    const marks = (p) => p.evaluate(() => ["picture", "letters"].map((k) => document.querySelectorAll(`[data-team-mark="${k}"], [data-team-code="${k}"]`).length));
    const places = (p) => p.evaluate(() => [...document.querySelectorAll("[data-lobby], [data-tile-teams], [data-tile-teams] > *")].map((e) => ((b) => [b.x, b.y, b.width, b.height].map(Math.round).join())(e.getBoundingClientRect())));
    const shot = (s, name) => s.p.screenshot({ path: path.join(SHOTS, `${name}.png`) });
    const tap = (p, sel) => p.locator(sel).first().evaluate((e) => e.click());

    console.log("-- the first page --");
    slow = 2_500;
    const door = await phone({ as: me.id, name: "Sam", espn: board });
    await door.p.waitForSelector("[data-tile-teams]");
    await wait(600);
    const before = await places(door.p);
    ok((await marks(door.p))[0] === 0, "the letters first, while ours is slow");
    await door.p.waitForSelector('[data-team-mark="picture"]', { timeout: 15_000 });
    await wait(400);
    ok(JSON.stringify(await places(door.p)) === JSON.stringify(before), "and as the pictures land nothing's moved");
    ok((await marks(door.p))[0] >= 8, "every team on it that's on a tile", await marks(door.p));
    ok(door.api.filter((x) => /pictures/.test(x)).length === 1, "asked for once", door.api);
    await shot(door, "door-in");
    slow = 0;
    const out = await phone({ name: "Dana", espn: board });
    await out.p.waitForSelector('[data-offer="lobbies"]');
    await wait(800);
    ok(!out.api.length && !(await out.p.locator("[data-tile-teams], [data-team-mark]").count()), "signed out, nothing's asked and it's as it was", out.api);
    await shot(out, "door-out");
    if (none) {
      const s = await phone({ as: none.id, name: "Mo", espn: board });
      await s.p.waitForSelector("[data-tile-teams]");
      await wait(1_500);
      ok((await marks(s.p))[0] === 0 && s.api.length === 1, "signed in with none on any couch: letters", [await marks(s.p), s.api]);
      const t = await phone({ as: none.id, thinks: me.id, name: "Sam", espn: board });
      await wait(2_500);
      ok((await marks(t.p))[0] === 0 && (await t.p.evaluate(() => localStorage.getItem("gys-play:who"))) === null, "a phone that thinks it's somebody else's: no picture, and it forgets who it thought it was");
    } else ok(false, "nobody in this copy is without pictures: not looked at");

    console.log("-- the room --");
    const [sam, dana] = [await phone({ as: me.id, name: "Sam" }), await phone({ name: "Dana" })];
    await sam.p.waitForSelector('[data-bar="play"]:not([disabled])', { timeout: 15_000 });
    await wait(600);
    await shot(sam, "door-code-in");
    await tap(sam.p, '[data-bar="start-one"]');
    await sam.p.waitForSelector("[data-watching]");
    await tap(sam.p, "[data-watching]");
    await sam.p.waitForSelector("[data-lobby]");
    const code = await sam.p.locator("[data-letters]").getAttribute("data-letters");
    await dana.p.locator("[data-code-box]").fill(code);
    await dana.p.waitForSelector('[data-door="found"] [data-bar="join"]:not([disabled])');
    await tap(dana.p, '[data-bar="join"]');
    await dana.p.waitForSelector("[data-lobby]");
    await tap(sam.p, '[data-bar="start"]');
    let n = 0;
    let seen = null;
    let last = "";
    for (const until = Date.now() + 9 * 60_000; Date.now() < until; await wait(300)) {
      const st = await sam.p.evaluate(() => ({ ask: document.querySelector('[data-phase="ask"]')?.dataset.ask ?? null, scored: [...document.querySelectorAll("[data-scored]")].some((e) => /touchdown/i.test(e.innerText)), hurry: !!document.querySelector("[data-hurry]:not([disabled])") }));
      if (st.ask && st.ask !== last) {
        last = st.ask;
        n++;
        await wait(900);
        if (st.scored) {
          seen = st.ask;
          await Promise.all([shot(sam, "room-in"), shot(dana, "room-out")]);
          break;
        }
        for (const s of [sam, dana]) await s.p.evaluate((k) => document.querySelectorAll("[data-mid-answer]")[k]?.click(), n % 2);
      } else if (!st.ask && st.hurry) await tap(sam.p, "[data-hurry]").catch(() => {});
    }
    ok(!!seen, "as far as a touchdown, with a question up");
    const said = await marks(sam.p);
    ok(said[0] >= 4 && said[1] === 0, "every mark and every code in the plays is the couch's picture", said);
    // In the score each is on the color its team has in this game, where its couch has the logo by itself; else it's the square it always is, with a border of that color.
    const score = await sam.p.evaluate(() => [...document.querySelectorAll("[data-score] [data-team-mark]")].map((e) => [e.dataset.teamMark, e.dataset.tonight]));
    ok(score.length === 2 && score.every(([m, t]) => m === "picture" && /^(logo|border)$/.test(t)), "and in the score, on tonight's color", score);
    ok((await marks(dana.p))[0] === 0 && !dana.api.length, "on the phone beside it, letters, and our server's never been asked", dana.api);
    await sam.p.evaluate((k) => document.querySelectorAll("[data-mid-answer]")[k]?.click(), 0);
    // The couch line waits for a quiet moment.
    await sam.p.waitForSelector("[data-couch-line]", { timeout: 90_000 });
    await wait(500);
    await shot(sam, "room-quiet-in");
    const cut = () => sam.p.evaluate(() => {
      const el = document.querySelector("[data-couch-line]");
      return { text: el.innerText.replace(/\s+/g, " "), over: [...el.querySelectorAll("*")].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !(e instanceof SVGElement)), wide: el.scrollWidth > innerWidth };
    });
    for (const [which, l] of [["", LINE], ["-long", LONG]]) {
      line = l;
      if (which) {
        // Read again as the score moves or a minute's gone: here, by the page being opened again on the same seat.
        await sam.p.reload();
        await sam.p.waitForSelector("[data-couch-line]", { timeout: 120_000 });
      }
      for (const w of [412, 360, 320]) {
        await sam.p.setViewportSize({ width: w, height });
        if (which) {
          await sam.p.reload();
          await sam.p.waitForSelector("[data-couch-line]", { timeout: 120_000 });
        }
        await wait(700);
        const c = await cut();
        ok(!c.over && !c.wide && (which || /Pick'em/.test(c.text) && /Couch Crew/.test(c.text) && /You said Raiders/.test(c.text)), `the top line whole at ${w}`, c);
        await sam.p.locator("[data-couch-line]").screenshot({ path: path.join(SHOTS, `line${which}-${w}.png`) });
        if (w === 320 && !which) await shot(sam, "room-320");
      }
    }
    await sam.p.setViewportSize({ width, height });
    // The teams side by side, the points' own sheet with its questions, and the last page.
    await tap(sam.p, "[aria-label*='side by side']");
    await wait(900);
    await shot(sam, "teams-in");
    await sam.p.keyboard.press("Escape");
    await wait(400);
    await tap(sam.p, "[data-you-bar]");
    await wait(900);
    await shot(sam, "yours-in");
    ok(sam.api.filter((x) => /pictures/.test(x)).every((x) => /team=7/.test(x) && x.match(/team=/g).length === 2), "in the room it asks for that game's two and no more", sam.api.filter((x) => /pictures/.test(x)));
    const told = [...sam.frames, ...dana.frames];
    ok(told.length > 10 && !told.some((x) => /data:image|pictures|abbr/.test(x) || x.includes(me.id) || x.includes(couch.id)), "nothing of it is ever said to the room, or by it");
    const wrong = [door, out, sam, dana].flatMap((s) => s.errors);
    ok(!wrong.length, "nothing thrown, and nothing the page's rule refused", wrong.slice(0, 3));
  } catch (e) {
    ok(false, `it stopped: ${e.stack}`);
  } finally {
    if (tokens.length) await q("DELETE FROM session WHERE token = ANY($1)", [tokens]).catch(() => {});
    for (const c of closers.reverse()) await Promise.resolve(c()).catch(() => {});
    await a.close();
    await pool.end();
  }
  console.log(failed ? "\nwrong" : "\nall right");
  process.exit(failed ? 1 : 0);
})();
