// Dev-only: a show's Games tab while nobody's playing anything there (src/new/show/us/play-here.tsx; docs/PLAN-play.md, "A show nobody plays yet"), on a local copy of production, as
// the first person on its biggest couch, and as somebody with no couch and somebody alone on one. Pictures of the first view and the whole page of each, then what a tap does: Yes to a story's
// question is on Start a game's page, and in the game once it's started; the wall opens a kind; finding one works where it stands.
//
//   BASE=http://localhost:<port> node scripts/dev-test/play-here-look.js --db=<a copy: restore_<name>, or <name>_look> --shots=<dir> --story="Harry Potter 1" --played="The Challenge 42" --soon="RuPaul's Drag Race 19"
//        [--over="Survivor 51"] [--series="Below Deck 13"] [--width=412] [--height=760] [--only=story,played,soon,over,alone,nocouch,walk,walls,first]
//   walls: the story's pictures on its tab and on the Games page, what's under "Not on this show", and each kind's page opened; and those of a series nobody's voted out of
//   first: a new person's first game (/start/4), for somebody whose show is the story: its own question, and a tap is the answer
//
// Needs a server up on that copy. What it changes for a scene (who watches, a show's games out of sight, two zt_ people) goes back as it was when it ends. The pictures have real people's
// faces and names, and real shows': they stay on this machine, never committed. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const DB = arg("db");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(restore_\w+|\w+_look)$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=<a local copy>");
url.pathname = `/${DB}`;
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const OUT = path.resolve(arg("shots", ".ui-atlas/play-here"));
const only = arg("only", "story,played,soon,over,alone,nocouch,walk,walls,first").split(",");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  let bad = 0;
  const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "ok  " : "FAIL"} ${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`));
  const undo = [];
  const season = async (said) => {
    const [, name, n] = /^(.*?)\s+(\d+)$/.exec(said.trim());
    const [s] = await q("SELECT ss.id, s.slug, ss.season_number AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE lower(s.name) LIKE lower($1) || '%' AND ss.season_number = $2 ORDER BY length(s.name) LIMIT 1", [name, Number(n)]);
    if (!s) throw new Error(`no ${said}`);
    return s;
  };
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = (await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at", [couch])).map((p) => p.id);
  /** They watch it, as far as `seen`, till the end of this. */
  const watches = async (user, sid, seen, keep = false) => {
    const [was] = await q("SELECT following, seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [user, sid]);
    if (was && keep) return;
    await q("INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, true) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = $3", [user, sid, seen]);
    undo.unshift(() => (was ? q("UPDATE show_follows SET following = $3, seen_through = $4 WHERE user_id = $1 AND season_id = $2", [user, sid, was.following, was.seen_through]) : q("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [user, sid])));
  };
  const zt = async (name, own) => {
    const id = `zt_ph_${name.toLowerCase()}_${process.pid}`;
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username) VALUES ($1, $2, $3, true, $1)`, [id, name, `${id}@example.test`]);
    undo.push(() => q(`DELETE FROM "user" WHERE id = $1`, [id]));
    if (own) {
      const [{ id: cid }] = await q("INSERT INTO couches (name) VALUES ('ZT One') RETURNING id", []);
      await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [cid, id]);
      undo.unshift(() => q("DELETE FROM couches WHERE id = $1", [cid]));
    }
    return id;
  };
  const as = async (user) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, user]);
    undo.unshift(() => q("DELETE FROM session WHERE token = $1", [token]));
    const phone = await open({ width: W, height: H, motion: "reduce" });
    const errors = [];
    phone.page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    await phone.page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }]);
    return { p: phone.page, close: phone.close, errors };
  };
  const settle = async (p) => {
    for (let was = "", still = 0, end = Date.now() + 45_000; Date.now() < end && still < 3; await p.waitForTimeout(400)) {
      const now = await p.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], .animate-pulse').length}|${document.body.innerText}`).catch(() => "");
      still = now === was && now.startsWith("0|") && now.length > 30 ? still + 1 : 0;
      was = now;
    }
  };
  /** The tab opened, how far what's on it moved once it was up, its pictures, and anything cut, over something else or in yellow twice. */
  const look = async (name, user, sid) => {
    const { p, close, errors } = await as(user);
    try {
      await p.goto(`${BASE}/show/${sid}/games`, { waitUntil: "load" });
      await p.locator('[data-play-here]:not([data-play-here="loading"])').first().waitFor({ timeout: 60000 }).catch(() => {});
      await settle(p);
      await p.waitForTimeout(1200);
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      const seen = await p.evaluate((h) => {
        const on = (e) => ((r) => r.top < h - 70 && r.bottom > 0 && r.width > 0)(e.getBoundingClientRect());
        const yellow = [...document.querySelectorAll("main button, main a")].filter((e) => on(e) && (e.matches(".bg-chyron") || [...e.querySelectorAll(".bg-chyron")].some((x) => x.getBoundingClientRect().height > 30)));
        return { yellow: yellow.map((e) => e.innerText.replace(/\s+/g, " ").trim()), first: [...document.querySelectorAll("[data-tab] h1, [data-tab] h2, [data-tab] h3")].filter(on).map((e) => e.innerText.replace(/\s+/g, " ").trim()), kinds: document.querySelectorAll("[data-kinds] [data-kind]").length, wide: document.scrollingElement.scrollWidth > innerWidth + 1, tall: document.scrollingElement.scrollHeight };
      }, H);
      ok(seen.yellow.length <= 1, `${name}: one yellow button at most in the first view`, seen.yellow);
      ok(!seen.wide && !errors.length, `${name}: as wide as the phone, no errors`, errors);
      ok(!/Nobody’s playing|Nobody played/.test(await p.evaluate(() => document.body.innerText)), `${name}: nobody's said to be playing nothing`);
      console.log(`     first view: ${seen.first.join(" / ")}; yellow: ${seen.yellow.join(" / ") || "none"}; ${seen.kinds} kinds; ${seen.tall}px`);
      // (Scrolled first: a picture off the screen isn't drawn till it's near.)
      for (let y = 0; y < seen.tall; y += 500) {
        await p.evaluate((to) => window.scrollTo(0, to), y);
        await p.waitForTimeout(80);
      }
      const at = await p.evaluate(() => { const w = document.querySelector("[data-start-on-page]"); w?.scrollIntoView({ block: "start" }); window.scrollBy(0, -52); return !!w; });
      await p.waitForTimeout(500);
      if (at) await p.screenshot({ path: path.join(OUT, `${name}-wall.png`) });
      await p.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
      await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(OUT, `${name}-foot.png`) });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.setViewportSize({ width: W, height: Math.min(9000, seen.tall) });
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(OUT, `${name}-whole.png`) });
      const over = await overlapsIn(p, seen.tall);
      ok(!over.length, `${name}: no words over words`, over.slice(0, 4));
    } finally {
      await close();
    }
  };
  try {
    const story = await season(arg("story"));
    if (only.some((x) => ["story", "walk"].includes(x))) for (const u of people.slice(1)) await watches(u, story.id, 1, true);
    if (only.includes("story")) await look("story", people[0], story.id);
    if (only.includes("played")) {
      const s = await season(arg("played"));
      const hid = await q("UPDATE leagues SET deleted_at = now() WHERE deleted_at IS NULL AND settings->>'showId' = $1 AND settings->>'wikiSeason' = $2 RETURNING id", [s.slug, String(s.n)]);
      undo.unshift(() => q("UPDATE leagues SET deleted_at = NULL WHERE id = ANY($1::uuid[])", [hid.map((x) => x.id)]));
      await look("played", people[0], s.id);
    }
    if (only.includes("soon")) {
      const s = await season(arg("soon"));
      for (const u of people.slice(0, 2)) await watches(u, s.id, 0);
      await look("soon", people[0], s.id);
    }
    if (only.includes("over") && arg("over")) await look("over", people[0], (await season(arg("over"))).id);
    if (only.includes("alone")) {
      const u = await zt("Kim", true);
      await watches(u, story.id, 2);
      await look("alone", u, story.id);
    }
    if (only.includes("nocouch")) {
      const u = await zt("Sam", false);
      await watches(u, story.id, 2);
      await look("nocouch", u, story.id);
    }
    if (only.includes("walk")) {
      const kept = Number((await q("SELECT count(*)::int AS n FROM story_questions WHERE season_id = $1", [story.id]))[0].n);
      const { p, close, errors } = await as(people[0]);
      const posts = [];
      p.on("request", (r) => r.method() === "POST" && /\/story|\/start/.test(r.url()) && posts.push(r.url().replace(BASE, "").replace(/[0-9a-f-]{36}/g, "…")));
      try {
        const tab = async () => (await p.goto(`${BASE}/show/${story.id}/games`, { waitUntil: "load" }), await p.locator("[data-lead-choices]").first().waitFor({ timeout: 60000 }), await settle(p));
        await tab();
        const asked = (await p.locator("[data-play-lead] h2").innerText()).trim();
        ok(/^Will we see it\? Episode \d+/.test((await p.locator("[data-play-lead=see]").innerText()).replace(/\s+/g, " ")), "it says which game that is, and which episode", await p.locator("[data-play-lead]").innerText());
        ok(!posts.length && Number((await q("SELECT count(*)::int AS n FROM story_questions WHERE season_id = $1", [story.id]))[0].n) === kept, "opening the tab writes nothing down", posts);
        await p.locator("[data-kinds] [data-kind]").nth(1).click();
        await p.locator("[data-one-page]").waitFor({ timeout: 30000 });
        await p.goBack();
        await p.locator("[data-one-page]").waitFor({ state: "detached", timeout: 15000 });
        ok(/\/games$/.test(new URL(p.url()).pathname), "a picture opens that kind's page, and Back is the tab");
        await p.locator("[data-find]").fill("will we");
        await p.waitForTimeout(500);
        ok((await p.locator("[data-found] [data-kind=see]").count()) === 1, "typing finds the one it led with too");
        await p.screenshot({ path: path.join(OUT, "walk-find.png") });
        await p.locator("[data-find-clear]").click();
        await p.locator('[data-lead-choices] [data-say="no"]').click();
        await p.locator("[data-said-first]").waitFor({ timeout: 30000 });
        await settle(p);
        ok((await p.locator("[data-said-first] h2").innerText()).trim() === asked && (await p.locator('[data-said-first] [data-say="no"]').getAttribute("aria-pressed")) === "true", "No to the question is on its page, with who's in under it");
        await p.screenshot({ path: path.join(OUT, "walk-said.png") });
        await p.locator('[data-said-first] [data-say="yes"]').click();
        await p.locator("[data-start-it]").click();
        await p.waitForURL(/\/game\//, { timeout: 60000 });
        const id = p.url().split("/game/")[1].split(/[?#]/)[0];
        undo.unshift(async () => {
          await q("DELETE FROM leagues WHERE id = $1", [id]);
          await q("DELETE FROM story_questions WHERE league_id = $1", [id]);
        });
        const [a] = await q("SELECT answer FROM game_answers WHERE league_id = $1", [id]);
        const [qid, says] = Object.entries(a?.answer ?? {})[0] ?? [];
        const [row] = qid ? await q("SELECT question FROM story_questions WHERE id = $1", [qid]) : [];
        ok(row?.question === asked && says === "yes", "started: what they answered is in the game, as they last said it", { asked, a, row });
        await settle(p);
        await p.screenshot({ path: path.join(OUT, "walk-started.png") });
        await p.goto(`${BASE}/show/${story.id}/games`, { waitUntil: "load" });
        await settle(p);
        ok((await p.locator("[data-play-here]").count()) === 0 && (await p.locator("[data-start-a-game]").count()) === 1, "with a game there, the tab's about it: Start a game by What's on");
        await p.screenshot({ path: path.join(OUT, "walk-after.png") });
        ok(!errors.length, "no errors on the way", errors);
      } finally {
        await close();
      }
    }
    if (only.includes("first")) {
      const u = await zt("Rose", true);
      const [{ couch_id: theirs }] = await q("SELECT couch_id FROM couch_members WHERE user_id = $1", [u]);
      const friend = await zt("Dev", false);
      await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [theirs, friend]);
      for (const x of [u, friend]) await watches(x, story.id, 2);
      const { p, close, errors } = await as(u);
      try {
        await p.goto(`${BASE}/start/4`, { waitUntil: "load" });
        await p.locator("[data-first-game]").waitFor({ timeout: 60000 }).catch(() => {});
        await settle(p);
        await p.screenshot({ path: path.join(OUT, "first.png") });
        ok((await p.locator("[data-first-game=see]").count()) === 1, "first: a story's first game is What happens next?", [p.url(), (await p.locator("body").innerText()).slice(0, 200)]);
        const asked = (await p.locator("[data-ready=see] h3").innerText()).trim();
        await p.locator('[data-ready-answer="yes"]').click();
        await p.locator("[data-first-game]").waitFor({ state: "detached", timeout: 60000 });
        await settle(p);
        await p.screenshot({ path: path.join(OUT, "first-made.png") });
        const [a] = await q("SELECT a.league_id AS id, a.answer FROM game_answers a JOIN leagues l ON l.id = a.league_id WHERE l.couch_id = $1", [theirs]);
        const [qid, says] = Object.entries(a?.answer ?? {})[0] ?? [];
        const [row] = qid ? await q("SELECT question FROM story_questions WHERE id = $1", [qid]) : [];
        undo.unshift(async () => {
          const gone = await q("DELETE FROM leagues WHERE couch_id = $1 RETURNING id", [theirs]);
          await q("DELETE FROM story_questions WHERE league_id = ANY($1::uuid[])", [gone.map((x) => x.id)]);
        });
        ok(row?.question === asked && says === "yes", "first: one tap started it, with their answer in", { asked, a, row });
        ok(!errors.length, "first: no errors", errors);
      } finally {
        await close();
      }
    }
    if (only.includes("walls")) {
      const { p, close, errors } = await as(people[0]);
      const LEAVING = ["outlast", "pool", "lives", "hat", "reverse", "norepeat", "h2hpicks", "halves", "redraft", "spread", "traitors", "bounty"];
      const names = () => p.$$eval("[data-kinds] [data-kind]", (xs) => xs.map((x) => [x.dataset.kind, x.getAttribute("aria-label").split(": ")[0]]));
      const up = async (sel) => {
        await p.locator(sel).first().waitFor({ timeout: 60000 });
        await settle(p);
        await p.waitForTimeout(900);
      };
      const wallShot = async (name) => {
        await p.evaluate(() => (document.querySelector("[data-start-on-page] [data-wall]").scrollIntoView({ block: "start" }), window.scrollBy(0, -160)));
        await p.waitForTimeout(700);
        await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      };
      const story0 = async (name) => {
        const all = await names();
        ok(all.length >= 3 && !all.some(([id]) => [...LEAVING, "overunder", "calls", "most", "own"].includes(id)), `${name}: nothing about who goes home, nor what they do`, all);
        console.log(`     ${name}: ${all.map((x) => x[1]).join(", ")}`);
        await wallShot(name);
        await p.locator("[data-not] button").click();
        const why = (await p.locator("[data-not] dl").innerText()).replace(/\s+/g, " ");
        ok(/Nobody goes home or wins/.test(why) && /Outlast/.test(why) && /Survival pool/i.test(why) && /don’t score points/.test(why), `${name}: they're said under Not on this show`, why);
        await p.locator("[data-not]").scrollIntoViewIfNeeded();
        await p.evaluate(() => window.scrollBy(0, 160));
        await p.waitForTimeout(400);
        await p.screenshot({ path: path.join(OUT, `${name}-not.png`) });
        await p.locator("[data-not] button").click();
      };
      try {
        await p.goto(`${BASE}/show/${story.id}/games`, { waitUntil: "load" });
        await up("[data-kinds] [data-kind]");
        await story0("walls-story");
        for (const [id] of (await names()).filter(([id]) => !["own", "sip"].includes(id))) {
          await p.locator(`[data-kinds] [data-kind="${id}"]`).click();
          await p.locator("[data-start-it]").waitFor({ timeout: 30000 });
          ok(!(await p.locator("[data-start-it]").isDisabled()), `${id}: its page opens, and it can be started`, await p.locator("[data-start-it]").innerText());
          await p.locator("[data-start-back]").last().click();
          await p.locator("[data-one-page]").waitFor({ state: "detached", timeout: 15000 });
        }
        await p.locator("[data-length=next]").click();
        await p.waitForTimeout(600);
        const night = await names();
        ok(!night.some(([id]) => LEAVING.includes(id)), "walls-story: nor for one night", night);
        console.log(`     walls-story, one night: ${night.map((x) => x[1]).join(", ")}`);
        await p.goto(`${BASE}/games`, { waitUntil: "load" });
        await up(`[data-on="${story.id}"]`);
        await p.locator(`[data-on="${story.id}"]`).click();
        await up("[data-kinds] [data-kind]");
        await story0("walls-games");
        if (arg("series")) {
          const s = await season(arg("series"));
          await p.goto(`${BASE}/show/${s.id}/games`, { waitUntil: "load" });
          await up("[data-kinds] [data-kind]");
          const all = await names();
          const first = all.findIndex(([id]) => LEAVING.includes(id));
          ok(first > 5 && all.slice(first).every(([id]) => LEAVING.includes(id)), "walls-series: the ones about who goes home are there, after all the rest", all.map((x) => x[1]));
          await wallShot("walls-series");
          await p.locator(`[data-kinds] [data-kind="${all[first][0]}"]`).scrollIntoViewIfNeeded();
          await p.evaluate(() => window.scrollBy(0, 260));
          await p.waitForTimeout(600);
          await p.screenshot({ path: path.join(OUT, "walls-series-last.png") });
        }
        ok(!errors.length, "walls: no errors", errors);
      } finally {
        await close();
      }
    }
  } finally {
    for (const f of undo) await f().catch((e) => console.log("left behind:", e.message));
    await c.end();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
