/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a night kept, walked on phones (docs/PLAN-guests.md, "A night kept" and "The couch line"): the built party page, this PC's own rooms
// (room-stage.js) and the app beside it at one address, as they are live. The routes by themselves are check-nights.js's.
//
//   node scripts/dev-test/check-nights-pages.js [parts: night,account,close,tabs,old,out,ties,line] [--tie] [--size=412x915] [--shots=<dir>] [--app=http://localhost:3141]
//
//   night    Sam, signed in from the app, hosts; Dana, with no account, comes in by the letters. A game played back to its end: the party has Sam's name and
//            face by itself; Dana's phone never asks our server for anything; both last pages; Sam's is kept with no tap; Dana keeps it, and has an account;
//            Your parties, one opened, one taken out; a room is never told an account
//            (--tie: Dana and Mo finish level)
//   account  "I have an account": signed in, and back on the same page with it kept; and from that page, signed in, nothing else of the app's answers
//   close    the page closed as Keep this night's tapped, and with no signal at the end: opened again, it's one account and one night
//   tabs     Keep this night in two tabs at once; and two rooms the same evening are two nights
//   old      the page as it was before this, open while the new one goes up: it plays to its end, and the new one finds the night to keep
//   out      signed out in the app: the party has forgotten them, and nobody's night is the next person's
//   ties     Your parties with nights that ended level every way they can: the same place is the same step and size, with a name each
//   line     the couch line on a live game: two games, one, opened; behind the television; never in a room's messages, and none for somebody with no account
//
// Needs: node_modules of this checkout's own (it runs next dev), `npm install` in rooms/ once, .env.local's local database, migrated, and the page built twice:
//   node scripts/play/build.js --rooms=http://localhost:3372 --site=http://localhost:3373 --out=.play-night
//   and, for `old`, a build from before this as .play-check
// `--app`: one that's up already, with BETTER_AUTH_URL=http://localhost:3373; else it starts its own and stops it. zt_nd people, and whoever's made here, gone
// after. Exit 1 on a failure. About ten minutes.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
if (!process.argv.some((a) => a.startsWith("--port="))) process.argv.push("--port=3372");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");
const { Pool } = require("pg");
const HERE = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = new Set((args.find((a) => !a.startsWith("--")) ?? "night,account,close,tabs,old,out,ties,line").split(","));
const [W, H] = arg("size", "412x915").split("x").map(Number);
const SHOTS = path.resolve(arg("shots", path.join(HERE, ".ui-atlas", "nights")));
const FRONT = 3373;
const SITE = `http://localhost:${FRONT}`;
process.env.BASE = SITE;
const { rooms, wait } = require("./room-stage");
const { serve } = require("../play/serve");
const fixture = require("./new-fixture");
const R = require("./check-rooms-page");
const { guest, tap, there, text, liveGame } = R;
fs.mkdirSync(SHOTS, { recursive: true });

let [passed, failed] = [0, 0];
const ok = (cond, what, more) => {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${cond || more === undefined ? "" : `  (${(typeof more === "string" ? more : JSON.stringify(more)).slice(0, 700)})`}`);
  return !!cond;
};
const PARTY = /^\/(play(\/.*)?|[b-df-hj-np-rtwxz]{4})$/i;
const BEGAN = new Date();

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  const closers = [];
  let line = null;
  try {
    // ---- one address, as it is live: the party's files, and the app for everything else ----
    const NEW = path.join(HERE, ".play-night");
    let page = await serve({ port: 0, dir: NEW, rooms: true });
    const swap = async (dir) => {
      await page.close();
      page = await serve({ port: 0, dir, rooms: true });
    };
    closers.push(() => page.close());
    const APP = arg("app", "http://localhost:3141");
    /** What the app's asked, whoever by. */
    const asked = [];
    const front = http.createServer((req, res) => {
      const at = new URL(req.url, SITE);
      const party = PARTY.test(at.pathname);
      if (!party) asked.push({ method: req.method, path: at.pathname });
      const headers = { ...req.headers };
      let to = req.url;
      if (line && at.pathname === "/api/party/games") {
        // The stand-in league's game, by the name the party has for it.
        Object.assign(headers, line.headers);
        at.searchParams.set("league", line.league);
        at.searchParams.set("event", line.event);
        to = at.pathname + at.search;
      }
      const inner = party ? new URL(page.url) : new URL(APP);
      const out = http.request({ host: "localhost", port: inner.port, path: to, method: req.method, headers }, (a) => (res.writeHead(a.statusCode, a.headers), a.pipe(res)));
      out.on("error", () => (res.headersSent ? res.end() : (res.writeHead(502), res.end())));
      req.pipe(out);
    });
    // next dev's own line to its pages.
    front.on("upgrade", (req, socket) => {
      const up = require("net").connect(Number(new URL(APP).port), "localhost", () => {
        up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
        up.pipe(socket).pipe(up);
      });
      for (const x of [up, socket]) x.on("error", () => (up.destroy(), socket.destroy()));
    });
    await new Promise((y) => front.listen(FRONT, y));
    closers.push(() => new Promise((y) => (front.closeAllConnections(), front.close(y))));

    if (!arg("app", null)) {
      const own = spawn(process.execPath, ["--max-old-space-size=2500", path.join(HERE, "node_modules", "next", "dist", "bin", "next"), "dev", "-p", "3141"], { cwd: HERE, env: { ...process.env, BETTER_AUTH_URL: SITE, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "pipe", "pipe"] });
      let said = "";
      for (const s of [own.stdout, own.stderr]) s.on("data", (d) => (said = (said + d).slice(-20_000)));
      closers.push(async () => {
        fs.writeFileSync(path.join(SHOTS, "app.log"), said);
        // Its own process, and what it started.
        spawn("taskkill", ["/PID", String(own.pid), "/T", "/F"], { stdio: "ignore" });
        await new Promise((r) => (own.exitCode != null ? r() : own.once("exit", r)));
      });
    }
    for (let i = 0; ; i++) {
      if (await fetch(`${APP}/api/me`).then((r) => r.status === 401, () => false)) break;
      if (i > 240) throw new Error("the app didn't start");
      await wait(1_000);
    }
    const r = await rooms({ port: 3372, sites: [SITE] });
    closers.push(() => r.close());
    const event = JSON.parse(fs.readFileSync(path.join(HERE, "src/play/kept-card.json"), "utf8")).event;
    const T = { r, dir: NEW, site: SITE, back: { event, league: "football/nfl", mode: "back", starts: Date.parse("2026-12-20T21:05Z"), teams: [["Broncos", "fb4f14"], ["Raiders", "101010"]] } };

    const w = await fixture.up(pool);
    await q(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
    await q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, 'own:fox.beanie.happy.smile', '#f2804b') ON CONFLICT (user_id) DO UPDATE SET face = EXCLUDED.face, colour = EXCLUDED.colour", [w.users.sam]);
    const SAM = w.users.sam;
    let ip = 0;
    /** Every phone still open, for a picture of where it was if a part stops. */
    const open = new Set();
    /** A part of it; one that stops says where every phone was, and the rest go on. */
    const part = async (name, run) => {
      if (!PARTS.has(name)) return;
      console.log(`\n-- ${name} --`);
      try {
        await run();
      } catch (e) {
        ok(false, `${name} stopped: ${String(e.stack).split("\n").filter((l) => !/node_modules/.test(l)).slice(0, 6).join(" ")}`);
        let n = 0;
        for (const s of open) for (const p of s.context.pages()) {
          console.log(`      ${p.url()}: ${(await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 300)).catch(() => "")) || "nothing"} ${s.errors.slice(-2).join(" / ").slice(0, 300)}`);
          await p.screenshot({ path: path.join(SHOTS, `stopped-${name}-${n++}.png`) }).catch(() => {});
        }
      }
      for (const s of open) await s.close().catch(() => {});
      open.clear();
      await swap(NEW);
    };
    /** A phone, with what it asks of the app and what it says to a room and hears. */
    const phone = async (more = {}) => {
      const s = await R.phone(T, { width: W, height: H, name: null, ip: `10.7.0.${++ip}`, pics: true, ...more });
      Object.assign(s, { app: [], said: [], heard: [] });
      // By the page that asks: a party's, or the app's own.
      s.context.on("request", (x) => {
        const u = new URL(x.url());
        if (u.origin === SITE && !PARTY.test(u.pathname)) s.app.push({ party: !x.isNavigationRequest() && PARTY.test(new URL(x.frame().url() || SITE).pathname), method: x.method(), path: u.pathname });
      });
      const hear = (p) =>
        p.on("websocket", (ws) => {
          if (!ws.url().includes(":3372")) return;
          ws.on("framesent", (f) => s.said.push(String(f.payload)));
          ws.on("framereceived", (f) => s.heard.push(String(f.payload)));
        });
      open.add(s);
      s.context.pages().forEach(hear);
      s.context.on("page", hear);
      return s;
    };
    const shot = async (p, name) => {
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await wait(700);
      await p.screenshot({ path: path.join(SHOTS, `${name}-${W}.png`) });
    };
    const signIn = async (s, who) => {
      if (!/\/signin/.test(s.p.url())) await s.p.goto(`${SITE}/signin`);
      // Its own taps, not the browser's: the form's there before the page is awake.
      await s.p.waitForFunction(() => ((e) => !!e && Object.keys(e).some((k) => k.startsWith("__reactProps")))(document.querySelector("#signin-identifier")), null, { timeout: 90_000 });
      await s.p.locator("#signin-identifier").fill(who);
      await s.p.locator("#signin-password").fill(fixture.PASSWORD);
      await s.p.locator('button[type="submit"]').click();
      await s.p.waitForURL((u) => !/\/signin/.test(u.pathname), { timeout: 120_000 });
    };
    const here = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("gys-play:who") ?? "null"));
    const known = (p, id) => p.waitForFunction((x) => JSON.parse(localStorage.getItem("gys-play:who") ?? "{}")?.id === x, id, { timeout: 90_000 });
    const rowsOf = (id) => q("SELECT id, letters, over, night FROM kept_nights WHERE user_id = $1 AND out_at IS NULL ORDER BY kept_at", [id]);
    const door = async (p) => {
      await p.goto(`${SITE}/play`);
      await p.waitForSelector("[data-me]:not([data-me=''])");
    };
    const join = async (p, code) => {
      await p.locator("[data-code-box]").fill(code);
      await p.waitForSelector('[data-door="found"]');
      await tap(p, '[data-bar="join"]');
      await p.waitForSelector("[data-lobby],[data-watch-along],[data-end]", { timeout: 20_000 });
    };
    /** Its address opened again, and in. */
    const reopen = async (p, code) => {
      await p.goto(`${SITE}/${code}`);
      // Straight in, where this phone was in it; the letters found, a tap.
      await p.waitForSelector('[data-end],[data-door="found"]', { timeout: 40_000 }).catch(() => {});
      if (await p.locator('[data-door="found"]').count()) await tap(p, '[data-bar="join"]');
      return there(p, "[data-end]", 40_000);
    };
    const start = async (p) => {
      await tap(p, '[data-bar="start-one"]');
      await p.waitForSelector("[data-watching]");
      await p.locator(`[data-watching="${event}"], [data-watching]`).last().evaluate((e) => e.click());
      await p.waitForSelector("[data-lobby]");
      return p.locator("[data-letters]").getAttribute("data-letters");
    };
    const answer = async (p, k) => (await there(p, '[data-play="ask"]', 60_000)) && tap(p, "[data-mid-answer]", k).catch(() => {});
    /** Somebody else's room, one question in, then ended by its host with whoever's here in it. */
    const quick = async (n, ps, { end = true } = {}) => {
      const mo = guest(T, "Mo", n, { animal: "bear", colour: "#8db85e" });
      const { code } = await (await r.ask("/open", { ip: mo.ip, method: "POST", body: JSON.stringify({ game: T.back, key: mo.key }) })).json();
      await mo.join(code);
      for (const p of ps) await join(p, code);
      const { listOf } = R.jiti("../../src/play/room/questions.ts");
      const kept = JSON.parse(fs.readFileSync(path.join(HERE, "src/play/kept-game.json"), "utf8"));
      mo.send({ k: "start", ...listOf(kept.facts, kept.averages) });
      for (const p of ps) await answer(p, 0);
      const c = mo.s.calls.at(-1);
      mo.send({ k: "a", q: c.id, a: Object.keys(c.body.odds)[1], b: 20 });
      await wait(6_000);
      const finish = async () => {
        mo.send({ k: "end" });
        for (const p of ps) await p.waitForSelector("[data-end]", { timeout: 30_000 });
        await wait(1_500);
      };
      if (end) await finish();
      return { code, host: mo, finish };
    };
    const people = async () => Number((await q(`SELECT count(*)::int AS n FROM "user"`))[0].n);

    await part("night", async () => {
      const s = await phone();
      await signIn(s, "zt_nd_sam");
      await known(s.p, SAM);
      const me = await here(s.p);
      ok(me.name === "Sam" && me.face === "fox.beanie.happy.smile" && me.colour === "#f2804b", "the app writes down who's signed in, as it opens", me);
      await door(s.p);
      ok((await s.p.locator("[data-name]").inputValue()) === "Sam" && (await s.p.locator("[data-me]").getAttribute("data-me")) === "fox.beanie.happy.smile", "the party has Sam's name in, and Sam's face");
      ok((await text(s.p, "[data-way]")) === "Home", "and the way to the app is Home, not Sign in");
      await shot(s.p, "0-door-signed-in");
      const code = await start(s.p);
      const [mo, bea] = [await guest(T, "Mo", 41, { animal: "bear", colour: "#8db85e" }).join(code), await guest(T, "Bea", 42, { animal: "penguin", colour: "#5089c9" }).join(code)];
      const d = await phone({ name: "Dana" });
      await join(d.p, code);
      await there(s.p, '[data-lobby="4"]');
      await tap(s.p, '[data-bar="start"]');
      for (let k = 0; k < 40; k++) {
        await s.p.waitForSelector('[data-play="ask"],[data-end]', { timeout: 90_000 }).catch(() => {});
        if (await s.p.locator("[data-end]").count()) break;
        await answer(s.p, k % 3 ? 0 : 1);
        await answer(d.p, k % 2);
        for (const [i, x] of [mo, bea].entries()) ((c) => c && x.send({ k: "a", q: c.id, a: Object.keys(c.body.odds)[args.includes("--tie") ? (k + i) % 2 : i ? (k + 1) % 2 : Number(k % 3 === 0)], b: [20, 10][i] }))(x.s.calls.at(-1));
        await wait(5_000);
        await s.p.locator("[data-hurry]:not([disabled])").first().evaluate((e) => e.click(), null, { timeout: 25_000 }).catch(() => {});
        if (k === 0) await shot(s.p, "1-playing-signed-in");
      }
      bea.send({ k: "say", x: "I had that one" });
      ok(await there(s.p, "[data-end]", 120_000), "to its end");
      await there(d.p, "[data-end]", 60_000);
      ok(await there(s.p, '[data-kept="yes"]', 20_000), "Sam's night is kept, with no tap", await text(s.p, "[data-end]"));
      const mine = await rowsOf(SAM);
      ok(mine.length === 1 && mine[0].over && mine[0].letters === code && mine[0].night.people.length === 4 && mine[0].night.end === "final", "one row, over, with everybody who played", mine);
      ok(!/I had that one/.test(JSON.stringify(mine)), "and nothing anybody said");
      await wait(1_500);
      await shot(s.p, "2-end-signed-in");
      await shot(d.p, "3-end-stranger");
      ok(!d.app.length, "Dana, with no account, has never asked our server for anything, from the door to the last page", d.app);
      const all = [...new Set(s.app.filter((x) => x.party).map((x) => `${x.method} ${x.path}`))];
      ok(all.every((x) => /^(POST \/api\/party\/nights|GET \/api\/party\/(games|pictures))$/.test(x)), "and Sam's party page, three things and no more", all);
      ok(s.said.length > 5 && ![...s.said, ...mo.got, ...bea.got].some((x) => x.includes(SAM) || /zt_nd|ZT Survivor/i.test(x)), "the room's never told whose account Sam is", s.said.slice(0, 2));
      // Dana keeps it.
      const at = asked.length;
      const before = await people();
      await tap(d.p, "[data-keep-it]");
      ok(await there(d.p, '[data-kept="yes"]', 60_000), "Dana taps Keep this night, and it's kept, on the same page", await text(d.p, "[data-keep]"));
      ok((await people()) === before + 1, "one account, made of the name Dana played under");
      const dana = await here(d.p);
      ok(dana?.name === "Dana" && (await rowsOf(dana.id)).length === 1, "it's Dana's, and the phone knows who Dana is", dana);
      ok(asked.slice(at).every((x) => x.path.startsWith("/api/party/")), "and that was the first our server heard", asked.slice(at));
      await wait(500);
      await shot(d.p, "4-end-just-kept");
      ok(new URL(d.p.url()).pathname === `/${code}`, "still in the party");
      // Your parties.
      await tap(d.p, '[data-kept] a[href^="/parties"]');
      ok(await there(d.p, "[data-night-open]", 120_000), "the way to it opens that night");
      await wait(1_500);
      await shot(d.p, "5-night-open");
      ok(/Broncos/.test(await text(d.p, "[data-podium]")) && (await d.p.locator("[data-table] li").count()) === 4, "as the last page had it", await text(d.p, "[data-podium]"));
      await d.p.locator("[data-page-bar] button").first().click();
      await wait(900);
      await shot(d.p, "6-your-parties");
      ok((await d.p.locator("[data-night]").count()) === 1, "one row, the night");
      // By the picture's list, on Sam's.
      await s.p.goto(`${SITE}/settings`);
      await s.p.locator('[data-row="parties"]').scrollIntoViewIfNeeded();
      await shot(s.p, "7-you");
      await wait(1_500);
      await s.p.locator('[data-row="parties"]').click();
      ok(await there(s.p, "[data-night]", 120_000), "Your parties is in the list behind your picture");
      await tap(s.p, "[data-night]");
      await there(s.p, "[data-night-open]");
      await wait(900);
      await s.p.locator('[data-row="take-out"]').scrollIntoViewIfNeeded();
      await shot(s.p, "8-night-foot");
      await s.p.locator('[data-row="take-out"]').click();
      await s.p.locator('[data-ask="take-out"]').getByRole("button", { name: "Take it out" }).click();
      ok(await there(s.p, "[data-no-parties]", 30_000), "taken out, there are none");
      await wait(600);
      await shot(s.p, "9-none");
      // Out, and in again.
      const set = await d.p.evaluate(() => fetch("/api/me/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "zt-pass-12345" }) }).then((x) => x.status));
      ok(set === 200, "Dana chooses a password", set);
      const user = (await q(`SELECT username FROM "user" WHERE id = $1`, [dana.id]))[0].username;
      await d.p.goto(`${SITE}/settings`);
      // (Tapped till the page is awake to hear it.)
      for (let i = 0; i < 20 && !(await d.p.locator('[data-ask="sign-out"]').count()); i++) (await d.p.locator('[data-row="sign-out"]').click(), await wait(700));
      await d.p.locator('[data-ask="sign-out"]').getByRole("button", { name: "Sign out" }).click();
      await d.p.waitForURL((u) => !/settings/.test(u.pathname), { timeout: 60_000 });
      ok((await here(d.p)) === null, "signed out, the phone's word for who's here is gone");
      await door(d.p);
      ok((await text(d.p, "[data-way]")) === "Sign in", "and the party has nobody");
      await signIn(d, user);
      await d.p.goto(`${SITE}/parties`);
      ok(await there(d.p, "[data-night]", 60_000), "in again, the night's there");
      const thrown = [...s.errors, ...d.errors].filter((e) => /TypeError|ReferenceError|Minified React|Hydration|Content Security/i.test(e));
      ok(!thrown.length, "nothing thrown on either", thrown.slice(0, 3));
      await s.close();
      await d.close();
    });

    await part("account", async () => {
      const s = await phone({ name: "Ry" });
      const { code } = await quick(51, [s.p]);
      ok(!s.app.length, "nothing asked before", s.app);
      await tap(s.p, "[data-have-one]");
      await s.p.waitForURL(/\/signin/, { timeout: 60_000 });
      await signIn(s, "zt_nd_riley");
      await s.p.waitForURL((u) => u.pathname === `/${code}`, { timeout: 120_000 });
      ok(await there(s.p, "[data-end]", 40_000), "signed in, and back on the same last page");
      ok(await there(s.p, '[data-kept="yes"]', 20_000), "with the night kept", await text(s.p, "[data-end]"));
      ok((await rowsOf(w.users.riley)).length === 1, "on the account that was there already");
      await shot(s.p, "10-back-with-account");
      // Signed in, from the party's own page: whatever's in it, three things of ours answer and no others.
      const api = fs.readdirSync(path.join(HERE, "src/app/api"), { recursive: true }).map(String).filter((f) => /route\.tsx?$/.test(f)).map((f) => `/api/${path.dirname(f).replace(/\\/g, "/")}`.replace(/\[+\.*(\w+)\]+/g, "1"));
      const tries = [...api.filter((u) => !u.startsWith("/api/party/")), "/api/party/../me", "/api/party/%2e%2e/me", "/api/partying", "/home", "/settings"];
      asked.length = 0;
      const through = await s.p.evaluate(async (urls) => {
        const got = [];
        for (const u of urls) for (const method of ["GET", "POST"]) await fetch(u, { method, credentials: "include", ...(method === "POST" && { body: "{}" }) }).then(() => got.push(`${method} ${u}`), () => {});
        return got;
      }, tries);
      ok(tries.length > 200 && !through.length && !asked.length, `none of the app's other ${tries.length} addresses can be asked from there, signed in`, [through.slice(0, 4), asked.slice(0, 4)]);
      const odd = await s.p.evaluate(() => Promise.all(["/api/party/..%2fme", "/api/party/me", "/api/party/nights/x"].map((u) => fetch(u, { credentials: "include" }).then(async (r) => [r.status, (await r.text()).includes("zt_nd")], () => [0, false]))));
      ok(odd.every(([n, told]) => (n === 0 || n >= 400) && !told), "nor got round by the folder it may", odd);
      await s.close();
    });

    await part("close", async () => {
      const s = await phone({ name: "Cleo" });
      const { code } = await quick(61, [s.p]);
      // Tapped, and the page gone before it's heard.
      const p = await s.context.newPage();
      await s.p.evaluate(() => document.querySelector("[data-keep-it]").click());
      await s.p.close();
      await wait(6_000);
      await reopen(p, code);
      ok(await there(p, "[data-keep-it],[data-kept]", 10_000), "closed as it was tapped, it's still there to keep, or kept");
      if (await p.locator("[data-keep-it]").count()) await tap(p, "[data-keep-it]");
      ok(await there(p, '[data-kept="yes"]', 40_000), "and kept");
      const cleos = await q(`SELECT id FROM "user" WHERE name = 'Cleo'`);
      ok(cleos.length === 1 && (await rowsOf(cleos[0].id)).length === 1, "one account, and one night", cleos.length);
      await s.close();
      // Closed without a tap, and come back to; then tapped with no signal.
      const t = await phone({ name: "Noor" });
      const { code: other } = await quick(63, [t.p]);
      const back = await t.context.newPage();
      await t.p.close();
      ok((await reopen(back, other)) && (await there(back, '[data-keep="ask"]', 10_000)), "closed with nothing tapped, the line's there when they come back");
      await tap(back, '[data-bar="again"]');
      ok((await there(back, "[data-door]", 8_000)) && (await wait(1_500), await back.locator("[data-door]").count()) === 1, "and Play something else is out of it, and stays out");
      // And from the party's front door, with no letters to hand.
      await door(back);
      ok(/Broncos at Raiders/.test(await text(back, "[data-last-night]")), "the door has the way back to it", await text(back, "[data-no-code]"));
      await shot(back, "14-door-last-party");
      // The rooms gone, as they are the next day: what this phone wrote down of it.
      await t.context.route(/:3372/, (x) => x.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: '{"why":"none"}' }));
      await back.evaluate(() => (window.WebSocket = class { constructor() { setTimeout(() => this.onclose?.({ code: 4004 }), 50); } close() {} send() {} }));
      await tap(back, "[data-last-night]");
      ok((await there(back, "[data-past]", 20_000)) && (await there(back, '[data-keep="ask"]')), "its room gone, that night's last page is still there, with the line");
      await wait(1_500);
      await shot(back, "15-past");
      await t.context.route(/api\/party/, (x) => x.abort());
      await tap(back, "[data-keep-it]");
      ok((await there(back, '[data-keep="ask"] [role="alert"]', 10_000)) && /signal/i.test(await text(back, '[data-keep] [role="alert"]')), "no signal: it says so, and nothing's said to be kept", await text(back, "[data-keep]"));
      await shot(back, "11-no-signal");
      await t.context.unroute(/api\/party/);
      await tap(back, "[data-keep-it]");
      ok(await there(back, '[data-kept="yes"]', 40_000), "tapped again with one, it's kept");
      await t.close();
    });

    await part("tabs", async () => {
      const s = await phone({ name: "Tess" });
      const { code } = await quick(71, [s.p]);
      const b = await s.context.newPage();
      await reopen(b, code);
      ok(await there(s.p, '[data-page="You’re in on another tab"]', 10_000), "the first tab says the place is open in the other");
      // What the two tabs would send, at once: each has the phone's one word for the tap.
      const both = await b.evaluate(() => {
        const key = Object.keys(localStorage).find((k) => k.startsWith("gys-play:night:"));
        const { night } = JSON.parse(localStorage.getItem(key));
        const body = JSON.stringify({ night, for: null, tap: true, make: { name: "Tess", face: "cat.duck.shades.gum", colour: "#5089c9" }, once: "ab".repeat(18) });
        const send = () => fetch("/api/party/nights", { method: "POST", headers: { "content-type": "application/json" }, body }).then((x) => x.json());
        return Promise.all([send(), send()]);
      });
      ok(both[0].here?.id && both[0].here.id === both[1].here?.id, "sent twice at once, from two tabs: one account", both);
      await b.evaluate((h) => (localStorage.setItem("gys-play:who", JSON.stringify(h)), dispatchEvent(new Event("gys-party"))), both[0].here);
      await tap(b, "[data-keep-it]");
      ok((await there(b, '[data-kept="yes"]', 30_000)) && (await rowsOf(both[0].here.id)).length === 1, "and one night, whichever tab says so");
      await door(b);
      await quick(72, [b]);
      ok(await there(b, '[data-kept="yes"]', 30_000), "another room the same evening is kept by itself, now there's an account");
      ok((await rowsOf(both[0].here.id)).length === 2, "and that's two nights", (await rowsOf(both[0].here.id)).length);
      await b.goto(`${SITE}/parties`);
      await there(b, "[data-night]", 60_000);
      await shot(b, "12-two-nights");
      await s.close();
    });

    await part("old", async () => {
      await swap(path.join(HERE, ".play-check"));
      const s = await phone({ name: "Olga" });
      const { code, finish } = await quick(81, [s.p], { end: false });
      await swap(NEW);
      await finish();
      ok((await there(s.p, "[data-end]")) && !(await s.p.locator("[data-keep]").count()), "the page from before, open as the new one goes up, plays to its last page as it was");
      ok(!s.errors.filter((e) => /TypeError|ReferenceError/.test(e)).length, "and throws nothing", s.errors.slice(-3));
      ok((await reopen(s.p, code)) && (await there(s.p, "[data-keep-it]", 10_000)), "opened again, the new page has the same night, to keep");
      await s.close();
    });

    await part("out", async () => {
      const s = await phone();
      await signIn(s, "zt_nd_jordan");
      await known(s.p, w.users.jordan);
      await door(s.p);
      await s.p.locator("[data-name]").fill("Jojo");
      // The night ends with our server away.
      await s.context.route(/api\/party/, (x) => x.abort());
      const { code } = await quick(91, [s.p]);
      ok(s.said.some((x) => /"name":"Jojo"/.test(x)) && (await here(s.p)).name === "Jordan", "called something else for tonight, Jordan's still Jordan in the app");
      ok(await there(s.p, '[data-kept="going"]', 10_000), "with our server away it doesn't say it's kept");
      await wait(4_500);
      ok(/on this phone/.test(await text(s.p, '[data-kept="going"]')), "and says where it is", await text(s.p, '[data-kept="going"]'));
      await shot(s.p, "13-waiting");
      await s.context.unroute(/api\/party/);
      await s.context.clearCookies();
      await signIn(s, "zt_nd_riley");
      await known(s.p, w.users.riley);
      await wait(3_000);
      ok((await rowsOf(w.users.riley)).every((x) => x.letters !== code), "Riley signs in on that phone: Jordan's night isn't Riley's");
      await door(s.p);
      ok((await s.p.locator("[data-name]").inputValue()) === "Riley", "nor is what Jordan was called for tonight");
      await reopen(s.p, code);
      ok(!(await s.p.locator("[data-keep],[data-kept]").count()), "and that night's last page offers Riley nothing");
      await s.context.clearCookies();
      await signIn(s, "zt_nd_jordan");
      let got = [];
      for (let i = 0; i < 40 && !got.length; i++) {
        await wait(500);
        got = (await rowsOf(w.users.jordan)).filter((x) => x.letters === code);
      }
      ok(got.length === 1, "Jordan back, it's sent as the app opens", got.length);
      await s.close();
    });

    await part("ties", async () => {
      const s = await phone();
      const who = ["Sam", "Mo", "Bea", "Dana", "Priya", "Gran", "Theo", "BigTuna", "Al"];
      const [animals, colours] = [["fox", "bear", "penguin", "owl", "tiger", "cat", "wolf", "frog", "bee"], ["#f2804b", "#8db85e", "#5089c9", "#a76bb0", "#e86f9a", "#cfc8bb"]];
      const nights = { "one-winner": [1, 2, 3, 4], "two-first": [1, 1, 3, 4], "three-first": [1, 1, 1, 4], "two-second": [1, 2, 2, 4], "two-first-two-third": [1, 1, 3, 3], "two-level": [null, null], "four-level": [null, null, null, null], "nine-level": Array(9).fill(null) };
      let hour = 0;
      const ids = {};
      for (const [name, places] of Object.entries(nights)) {
        const people = places.map((place, i) => ({ name: who[i], face: require("./face-of").codeOf(animals[i]), colour: colours[i % 6], points: place ? 280 - place * 20 : 200, place, ...(i === 0 && { you: true }) }));
        const night = { letters: "ZZTT", started: Date.now() - ++hour * 3_600_000, at: Date.now(), event, mode: "live", starts: T.back.starts, teams: T.back.teams, score: [31, 30], end: "final", played: true, right: 3, of: 7, best: null, people };
        ids[name] = (await q("INSERT INTO kept_nights (user_id, letters, started, night, over) VALUES ($1, $2, to_timestamp($3 / 1000.0), $4, true) RETURNING id", [SAM, night.letters, night.started, JSON.stringify(night)]))[0].id;
      }
      await signIn(s, "zt_nd_sam");
      for (const [name, places] of Object.entries(nights)) {
        await s.p.goto(`${SITE}/parties?page=night&night=${ids[name]}`);
        await s.p.waitForSelector("[data-stand]", { timeout: 90_000 });
        await wait(2_200);
        const at = await s.p.evaluate(() =>
          [...document.querySelectorAll("[data-stand]")].map((e) => {
            const [f, b] = [e.querySelector("[data-stand-face]").getBoundingClientRect(), e.querySelector("[data-stand-step]").getBoundingClientRect()];
            const n = e.querySelector("[data-stand-face] + b");
            return { place: e.dataset.stand, size: Math.round(f.width), top: Math.round(f.top), step: Math.round(b.top), wide: Math.round(b.width), name: n?.textContent ?? null, cut: f.left < e.getBoundingClientRect().left - 1 || f.right > e.getBoundingClientRect().right + 1 || (n ? n.scrollWidth > n.clientWidth : false) };
          })
        );
        const groups = Object.values(Object.groupBy(at, (x) => x.place));
        ok(groups.every((g) => new Set(g.map((x) => JSON.stringify([x.size, x.top, x.step, x.wide]))).size === 1), `${name}: the same place is the same height and size`, at);
        ok(groups.every((g) => g.length === 1 || g.every((x) => x.name)) && !at.some((x) => x.cut), `${name}: a name under each who shares one, and nothing's cut`, at);
        ok(places.length > 5 || at.length === places.filter((x) => (x ?? 1) <= 3).length, `${name}: everybody who's on it is there`, at.length);
        await shot(s.p, `30-tie-${name}`);
      }
    });

    await part("line", async () => {
      const { api } = require("./browser");
      line = await require("./check-couch-line").up(pool, { signedIn: api, into: 50 });
      const alex = (await q(`SELECT id FROM "user" WHERE username = 'zt_nd_alex'`))[0].id;
      const game = liveGame(Date.now() - line.first, { s: require("../../tests/fixtures/espn/nfl-401872958.json") });
      const mo = guest(T, "Mo", 95, { animal: "bear", colour: "#8db85e" });
      const { code } = await (await r.ask("/open", { ip: mo.ip, method: "POST", body: JSON.stringify({ game: { event: game.event, league: "football/nfl", mode: "live", starts: Math.round(line.first), teams: [["Cardinals", "a40227"], ["49ers", "aa0000"]] }, key: mo.key }) })).json();
      await mo.join(code);
      const mine = async () => {
        const s = await phone({ espn: game.answer });
        await signIn(s, "zt_nd_alex");
        await known(s.p, alex);
        await door(s.p);
        return s;
      };
      /** Past "How are you watching?", with nothing asked. */
      const settle = async (p) => {
        if (await there(p, '[data-btn="tv-none"]', 30_000)) await tap(p, '[data-btn="tv-none"]').catch(() => {});
        await p.waitForSelector('[data-play="watch"]', { timeout: 60_000 }).catch(() => {});
      };
      const s = await mine();
      const d = await phone({ name: "Dana", espn: game.answer });
      await join(s.p, code);
      await join(d.p, code);
      mo.send({ k: "start" });
      await s.p.waitForSelector("[data-watch-along]", { timeout: 40_000 });
      ok(await there(s.p, "[data-couch-line]", 90_000), "Alex's own games on it, over the party's page");
      ok((await s.p.locator("[data-couch-line]").getAttribute("data-couch-line")) === "2", "two, on one line", await text(s.p, "[data-couch-line]"));
      ok(/Only you see this/.test(await s.p.locator("[data-couch-line]").getAttribute("aria-label")), "that says only you see it");
      await settle(s.p);
      await shot(s.p, "20-line-two");
      await tap(s.p, "[data-couch-line]");
      await wait(900);
      await shot(s.p, "21-line-two-open");
      ok((await s.p.locator("[data-couch-game]").count()) === 2 && (await s.p.locator("[data-couch-people] li").count()) >= 3 && (await s.p.locator("[data-watch-along]").count()) === 1, "opened in place: both games, Alex's players and the table");
      const pics = await s.p.evaluate(() => [...document.querySelectorAll("[data-couch-people] img, [data-couch-table] img")].map((i) => [i.src.replace(/^.*\/(?=[^/]+\/[^/]+$)/, "").slice(0, 60), i.complete && i.naturalWidth > 0]));
      ok(pics.length >= 7 && pics.every(([, here]) => here), "every player has their picture and everybody their face", pics);
      await s.close();
      // One of them only.
      await q("UPDATE leagues SET deleted_at = now() WHERE id = $1", [line.leagueId]);
      const one = await mine();
      await one.p.locator("[data-name]").fill("Al");
      await join(one.p, code);
      ok((await there(one.p, '[data-couch-line="1"]', 90_000)) && /ZT Survivor 51/.test(await text(one.p, "[data-couch-line]")), "one game: the couch, the game, the place and the points", await text(one.p, "[data-couch-line]"));
      await settle(one.p);
      await shot(one.p, "22-line-one");
      await tap(one.p, "[data-couch-line]");
      await wait(900);
      await shot(one.p, "23-line-one-open");
      await one.p.keyboard.press("Escape");
      // The television further back: what was read ahead of it goes, till it's read again as of then.
      const asks = () => one.app.filter((x) => x.path === "/api/party/games").length;
      const n = asks();
      await tap(one.p, "[data-tv]");
      await tap(one.p, '[data-far="60"]');
      await one.p.keyboard.press("Escape");
      // Ten looks a second, for as long as it takes to be asked again: what's on it is never from past the play this phone's at.
      let ahead = 0;
      let seen = 0;
      for (const until = Date.now() + 70_000; Date.now() < until; await wait(100)) {
        const [asOf, at] = await one.p.evaluate(() => (document.querySelector("[data-couch-line]")?.getAttribute("data-as-of") ?? "0 0").split(" ").map(Number));
        if (at) seen++;
        if (asOf > at) ahead++;
      }
      ok(seen > 0 && !ahead, "the television further back, and what's on the line is never from past the play this phone's at", { seen, ahead });
      ok((await there(one.p, "[data-couch-line]", 60_000)) && asks() - n <= 2, "asked again a time or two in a minute and more", [n, asks()]);
      await tap(one.p, "[data-couch-line]");
      await wait(700);
      await shot(one.p, "24-line-behind-open");
      ok(/further on than you are/.test(await text(one.p, "[data-couch-open]")), "with a word on its own page's door that it's ahead");
      ok(!d.app.length && !(await d.p.locator("[data-couch-line]").count()), "Dana, with no account, has no line and asked nothing", d.app);
      const words = [...s.said, ...one.said, ...mo.got, ...d.heard];
      ok(words.length > 5 && !words.some((x) => /ZT Survivor|A draft|Pick'em|party\/games/i.test(x) || x.includes(line.couchId) || x.includes(alex)), "nothing of it goes to the room, or to anybody in it", words.filter((x) => /ZT Survivor|draft/i.test(x)).slice(0, 2));
      await d.close();
      await one.close();
      mo.drop();
    });
  } catch (e) {
    ok(false, `it stopped: ${e.stack}`);
  } finally {
    if (line) await require("./sport-live-fixture").down(pool, line).catch((e) => console.error(e.message));
    await fixture.down(pool).catch((e) => console.error(e.message));
    // Whoever was made here by a name, and nobody else.
    await pool.query(`DELETE FROM "user" WHERE "createdAt" >= $1 AND name = ANY($2) AND email LIKE '%@no-email.invalid'`, [BEGAN, ["Dana", "Cleo", "Noor", "Tess", "Olga", "Ry"]]).catch((e) => console.error(e.message));
    for (const c of closers.reverse()) await Promise.resolve(c()).catch(() => {});
    await pool.end();
  }
  console.log(`\n${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})();
