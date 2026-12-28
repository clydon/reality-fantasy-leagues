// Dev-only: the top of Games, Play live (docs/PLAN-lobbies.md, "The pages"; src/new/play/play-live.tsx), as three people see it: the first on the biggest couch with a move waiting (else its first), somebody with an
// account and nothing else, and a guest who's walked into a lobby. For each: it's there whole, one yellow in the first view, Join's page has a way in, Create's sheet opens on theirs, a code goes where it says, and nothing
// moves. The number's checked against a count of our own: none, then three guests with a watch along open, then those and football's.
//
//   ROOMS_URL=http://localhost:8797 ROOMS_ON_FILE=<a file that's there> LOBBIES_KEY=<anything> LOBBY_REDDIT=off bash agent-dev.sh <folder> <port> <a copy: restore_, rfl_> node scripts/dev-test/look-play-live.js [--size=412x760] [--out=<dir>] [--rooms=8797]
//
// Needs the app on $BASE (which has those set as well, for a football game to be on it and its rooms to be counted) and a local copy of the database that's this look's own. Its sessions, seats and people are taken out at the end.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const BASE = process.env.BASE || "http://localhost:3000";
const OUT = path.resolve(arg("out", ".ui-atlas/play-live"));
const SIZES = arg("size", "412x760").split(",").map((s) => s.split("x").map(Number));
let bad = 0;
const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw).slice(0, 500)}`}`), is);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  if (!/@localhost[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a database on this PC, never the real one");
  fs.mkdirSync(OUT, { recursive: true });
  const says = { on: true, games: {} };
  const rooms = require("http").createServer((q, r) => r.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end(JSON.stringify(/desk/.test(q.url) ? { on: true, lobbies: Object.entries(says.games).map(([event, g]) => ({ event, n: g.n })) } : says))).listen(Number(arg("rooms", "8797")));
  const { Pool } = require("pg");
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const [made, sessions] = [[], []];
  const cookieOf = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    sessions.push(token);
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    return `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  };
  const get = (url, cookie) => fetch(BASE + url, { headers: cookie ? { cookie } : {} }).then((r) => r.json());
  const playing = async (cookie) => (await wait(10_500), (await get("/api/lobbies/playing", cookie)).n);
  const before = (await db.query("SELECT now() AS t")).rows[0].t;
  try {
    // ---------- who ----------
    const { rows: couch } = await db.query('SELECT user_id AS id FROM couch_members WHERE couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC LIMIT 1) ORDER BY joined_at');
    let due = null;
    for (const m of couch) {
      const cookie = await cookieOf(m.id);
      const home = await get("/api/me/home", cookie);
      due ??= { cookie, id: m.id };
      if ((home.moves ?? []).some((x) => x.kind !== "results")) { due = { cookie, id: m.id }; break; }
    }
    const bare = crypto.randomUUID();
    made.push(bare);
    await db.query(`INSERT INTO "user" (id, name, username, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Sam', $2, $3, true, now(), now())`, [bare, `zt_pl_${bare.slice(0, 6)}`, `zt-${bare.slice(0, 8)}@example.com`]);
    const wall = await get("/api/lobbies/wall");
    const game = wall.posters.find((p) => p.match);
    console.log(`      on the wall: ${wall.posters.map((p) => `${p.name} (${p.when})`).slice(0, 8).join(", ")}; ${wall.doors.length} open`);
    const guests = [];
    for (let i = 0; i < 3; i++) {
      const once = crypto.randomBytes(18).toString("hex");
      const d = wall.doors[0];
      const r = await fetch(`${BASE}/api/lobbies/join`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, "x-gys-once": once, "x-forwarded-for": `10.9.0.${i + 1}` }, body: JSON.stringify({ season: d.season, episode: d.episode, kind: d.kind }) });
      const is = await r.json();
      if (!ok(r.ok, `a guest walks in: ${d.kind}`, is)) throw new Error("no guest");
      guests.push({ lobby: is.lobby, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
    }
    // ---------- the number ----------
    const start = await playing(due.cookie);
    ok(start === 0, "nobody has a watch along open: nothing to say", start);
    const here = (g) => fetch(`${BASE}/api/lobbies/${g.lobby}`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, cookie: g.cookie }, body: '{"do":"here"}' });
    await here(guests[0]);
    const own = await playing(guests[0].cookie);
    ok(own === 0, "only whoever's asking: nothing to say", own);
    ok((await get("/api/lobbies/playing", due.cookie)).n === 1, "and to anybody else that's one");
    for (const g of guests) await here(g);
    const three = await playing(due.cookie);
    ok(three === 3, "three guests watching: three", three);
    if (game) {
      says.games[game.match.event] = { n: 4, faces: [] };
      const seven = await playing(due.cookie);
      ok(seven === 7, "and four in a football room: seven", seven);
    } else console.log("      no football on today's wall");
    // ---------- the page ----------
    for (const [width, height] of SIZES)
      for (const [who, cookie] of [["due", due.cookie], ["bare", await cookieOf(bare)], ["guest", guests[1].cookie]]) {
        for (const g of guests) await here(g);
        const { page, close, errors } = await open({ width, height, motion: "reduce" });
        const at = `${who} ${width}`;
        // (A move of a real league's can name who's gone from it, and these pictures are for showing: it says "Your move" in every one of them.)
        const shot = async (n) => {
          await page.evaluate(() => document.querySelectorAll("[data-game-due] b:first-of-type").forEach((b) => (b.textContent = "Your move")));
          await page.screenshot({ path: path.join(OUT, `${who}-${n}-${width}.png`) });
        };
        try {
          await page.context().addCookies([...cookie.split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: BASE })), { name: "gys_tour", value: "off", url: BASE }]);
          await page.addInitScript(() => {
            window.__at = [];
            const look = () => {
              const e = document.querySelector("[data-play-live]");
              if (e) window.__at.push([Math.round(e.getBoundingClientRect().height), Math.round((e.nextElementSibling ?? e).getBoundingClientRect().top)].join());
              requestAnimationFrame(look);
            };
            look();
          });
          await page.goto(`${BASE}/games`, { waitUntil: "load" });
          await page.waitForSelector("[data-join-line]", { timeout: 90_000 });
          await page.waitForSelector("[data-playing-now]", { timeout: 20_000 }).catch(() => {});
          await page.waitForLoadState("networkidle").catch(() => {});
          await page.waitForTimeout(2500);
          await shot("top");
          const is = await page.evaluate(() => {
            const yellow = getComputedStyle(document.documentElement).getPropertyValue("--chyron").trim();
            const rgb = ((d) => ((d.style.color = yellow), document.body.append(d), ((c) => (d.remove(), c))(getComputedStyle(d).color)))(document.createElement("i"));
            const box = (e) => e.getBoundingClientRect();
            const s = document.querySelector("[data-play-live]");
            return {
              text: s.innerText.replace(/\s+/g, " "), tall: Math.round(box(s).height), join: s.querySelector("[data-way=join]").getAttribute("href"), going: document.querySelector("[data-games-going]")?.innerText ?? null,
              yellow: [...document.querySelectorAll("a, button, span")].filter((e) => getComputedStyle(e).backgroundColor === rgb && box(e).top < innerHeight - 60 && box(e).left < innerWidth && box(e).width > 40).map((e) => (e.closest("a, button") ?? e).innerText.replace(/\s+/g, " ").slice(0, 50)),
              cut: [...s.querySelectorAll("b, span")].filter((e) => box(e).right > box(e.closest("a, button") ?? s).right + 1 || box(e).bottom > box(e.closest("a, button") ?? s).bottom + 1).map((e) => e.innerText),
              wide: document.documentElement.scrollWidth - innerWidth, was: [...new Set(window.__at)],
            };
          });
          console.log(`      ${at}: ${is.text} | ${is.tall} px | ${is.join} | ${is.going}`);
          ok(!is.cut.length && is.wide <= 0, `${at}: nothing cut or off the side`, is);
          ok(new Set(is.was.map((x) => x.split(",")[0])).size === 1, `${at}: one height from its first frame`, is.was);
          ok(is.yellow.length <= 1, `${at}: one yellow at most in the first view`, is.yellow);
          ok(new RegExp(`${game ? 7 : 3} playing now`).test(is.text), `${at}: the number`, is.text);
          await page.locator("[data-way=make]").click();
          await page.waitForSelector("[data-make-from] [data-make]", { timeout: 15_000 });
          await page.waitForTimeout(1500);
          await shot("make");
          const make = await page.evaluate(() => ({ n: document.querySelectorAll("[data-make]").length, drawn: [...document.querySelectorAll("[data-make] img")].filter((i) => i.naturalWidth).length, first: document.querySelector("[data-make]").getAttribute("href"), blank: [...document.querySelectorAll("[data-make] img")].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src) }));
          ok(make.n > 2 && make.drawn > 2 && /with=friends/.test(make.first) && !make.blank.length, `${at}: Create's sheet, ${make.n} to pick from`, make);
          await page.locator("[data-make]").first().click();
          await page.waitForURL(/with=friends/, { timeout: 60_000 });
          await page.waitForSelector("[data-lobby]", { timeout: 60_000 });
          await page.waitForTimeout(1200);
          await shot("made");
          await page.goto(`${BASE}/games`, { waitUntil: "load" });
          await page.waitForSelector("[data-join-line]", { timeout: 60_000 });
          await page.locator("[data-got-code]").click();
          await page.locator("[data-code-input]").fill("KSRM");
          await page.waitForTimeout(500);
          await shot("code");
          await page.locator("[role=dialog] form button[type=submit]").click();
          ok(await page.waitForURL(/\/KSRM$/, { timeout: 60_000 }).then(() => true, () => false), `${at}: a code goes to its own page`, page.url());
          await page.goto(`${BASE}/games`, { waitUntil: "load" });
          await page.waitForSelector("[data-join-line]", { timeout: 60_000 });
          await page.locator("[data-way=join]").click();
          await page.waitForURL(/\/lobbies\//, { timeout: 60_000 });
          await page.waitForTimeout(3000);
          await shot("join");
          const door = await page.locator("main, body").first().innerText();
          ok(/join|you’re in|back in|watch/i.test(door), `${at}: Join's page has the way in`, door.slice(0, 300));
          ok(!errors.filter((e) => !/404|Failed to load/.test(e)).length, `${at}: no errors`, errors);
        } finally {
          await close();
        }
      }
  } finally {
    await db.query("DELETE FROM session WHERE token = ANY($1)", [sessions]);
    await db.query(`DELETE FROM lobby_seats WHERE came_at >= $1`, [before]);
    await db.query(`DELETE FROM "user" WHERE id = ANY($1) OR id IN (SELECT u.id FROM "user" u WHERE u."createdAt" >= $2 AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.user_id = u.id))`, [made, before]).catch((e) => console.log(`      left behind: ${e.message}`));
    await db.end();
    rooms.close();
  }
  console.log(bad ? `${bad} NOT RIGHT` : "ALL RIGHT");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
