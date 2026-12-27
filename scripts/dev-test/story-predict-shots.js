// "Will we see it?" on a competition, shot as one person walks it at 412 x 760 (docs/PLAN-story-games.md, "On every show"): the show's Games tab with nothing going, a card, the five listed, the episode before's as it came
// out in the reveal and on its page, and the game on the Games tab and on Tonight.
//
//   BASE=http://localhost:<port> node scripts/dev-test/story-predict-shots.js --db=<a local copy> --who=<username> --show=<season id> --at=<the last episode they've seen> --out=<folder outside the repo>
//        [--offers="<what to count>|<the guess>|<a face's address>"] [--five=<json: the next episode's, as story-notes.ts kept gives them>] [--w=412 --h=760]
//
// The app on BASE reads the same copy. It holds real people's data, so the pictures stay out of the repo. The person's marks on the show and any game of theirs there are put aside while it runs and put
// back after; the game it makes is deleted, with whoever of the couch it seats. Nothing past --at is ever opened.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [OUT, SHOW, AT] = [path.resolve(arg("out", ".ui-atlas/stories/predictions")), arg("show"), Number(arg("at"))];
const SPEC = (from) => ({ spec: 1, span: { from, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "Will we see it?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] });

(async () => {
  const url = Object.assign(new URL(process.env.AUTH_DATABASE_URL), { pathname: `/${arg("db")}` });
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !arg("db")) throw new Error("a copy on this PC only");
  const db = new Pool({ connectionString: url.toString(), max: 2 });
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  fs.mkdirSync(OUT, { recursive: true });
  const [me] = await q(`SELECT u.id, m.couch_id AS couch FROM "user" u JOIN couch_members m ON m.user_id = u.id JOIN couches c ON c.id = m.couch_id WHERE u.username = $1 ORDER BY (m.role = 'owner') DESC LIMIT 1`, [arg("who")]);
  const crew = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1", [me.couch]);
  const follows = await q("SELECT user_id, seen_through, keep_up, following FROM show_follows WHERE season_id = $1", [SHOW]);
  const aside = await q("UPDATE leagues l SET deleted_at = now() FROM shows s, show_seasons ss WHERE ss.id = $1 AND s.id = ss.show_id AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL RETURNING l.id", [SHOW]);
  const kept = await q("UPDATE story_questions SET dropped_at = now() WHERE season_id = $1 AND dropped_at IS NULL RETURNING id", [SHOW]);
  const tokens = [];
  const cookie = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    return encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  };
  const call = async (c, method, to, body) => {
    const r = await fetch(BASE + to, { method, headers: { cookie: `better-auth.session_token=${c}`, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status >= 400) console.log(`${method} ${to.replace(/[0-9a-f-]{36}/g, "…")}: ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
    return j;
  };
  const mark = (id, n) => q("INSERT INTO show_follows (user_id, season_id, seen_through, keep_up) VALUES ($1, $2, $3, 'off') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true", [id, SHOW, n]);
  let game = null;
  let b = null;
  try {
    if (arg("five"))
      for (const [i, x] of JSON.parse(fs.readFileSync(arg("five"), "utf8")).entries())
        await q("INSERT INTO story_questions (season_id, episode_number, position, question, who, source, about, grew_from, grew_in) VALUES ($1, $2, $3, $4, $5, 'bot', $6, $7, $8)", [SHOW, AT + 1, i + 1, x.question, x.who, x.about && JSON.stringify(x.about), x.line, x.line ? (x.from ?? AT) : null]);
    const mine = await cookie(me.id);
    b = await open({ width: Number(arg("w", "412")), height: Number(arg("h", "760")) });
    const p = b.page;
    p.setDefaultTimeout(30000);
    await p.context().addCookies([{ name: "better-auth.session_token", value: mine, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    const go = async (to, wait = 1200) => {
      await p.goto(BASE + to, { waitUntil: "load", timeout: 120000 });
      await b.quiet(800, 30000);
      await p.waitForTimeout(wait);
    };
    const shot = async (name) => {
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      console.log(name, await p.evaluate(() => (document.documentElement.scrollWidth > innerWidth ? `WIDER by ${document.documentElement.scrollWidth - innerWidth}` : "")));
    };
    const tab = `/show/${SHOW}/games`;
    // (A development server makes a page the first time it's asked for: waited for by what's on it.)
    const there = (sel) => p.locator(sel).first().waitFor({ timeout: 90000 }).catch(() => console.log(`never saw ${sel}`));
    await go(tab);
    await there("[data-play-lead]");
    await p.waitForTimeout(3000);
    await shot("1-games-tab");
    await there("[data-surprise-section] img");
    await p.evaluate(() => document.querySelector("[data-surprise-section]")?.scrollIntoView({ block: "start" }));
    await p.waitForTimeout(3500);
    await shot("2-played-out");
    await p.evaluate(() => document.querySelector('section[aria-label="More games"], section[aria-label="Every game"]')?.scrollIntoView({ block: "start" }));
    await p.waitForTimeout(1500);
    await shot("3-the-wall");

    // The game, begun an episode back, so the last one they've seen is one they said something about.
    for (const c of crew) await mark(c.id, AT - 1);
    const made = await call(mine, "POST", `/api/seasons/${SHOW}/start?couch=${me.couch}`, { spec: SPEC(AT), name: "Will we see it?", tell: false });
    game = made.leagueId;
    if (!game) throw new Error("no game");
    const seats = [mine];
    for (const c of crew.filter((x) => x.id !== me.id)) {
      const theirs = await cookie(c.id);
      await call(theirs, "POST", `/api/couches/${me.couch}/games/${game}`, { action: "join", start: AT });
      seats.push(theirs);
    }
    const five = (await call(mine, "GET", `/api/seasons/${SHOW}/story?league=${game}&episode=${AT}`)).items ?? [];
    for (const [i, c] of seats.entries()) await call(c, "POST", `/api/seasons/${SHOW}/answers?league=${game}`, { episode: AT, answers: { see: Object.fromEntries(five.map((x, j) => [x.id, (i * 3 + j) % (i + 2) ? "no" : "yes"])) } });
    await go(`/show/${SHOW}?at=tonight`);
    await call(mine, "POST", `/api/seasons/${SHOW}/reveal`, { episode: AT, couch: me.couch });
    await go(tab, 2500);
    await shot("4-games-tab-playing");
    const at = (n) => `${tab}?page=story&season=${SHOW}&game=${game}&ep=${n}`;
    await go(at(AT));
    await there("[data-story-rows]");
    await p.waitForTimeout(1500);
    await shot("5-how-it-went");
    await p.evaluate(() => document.querySelector("[data-story-rows]")?.lastElementChild?.scrollIntoView({ block: "end" }));
    await p.waitForTimeout(500);
    await shot("6-how-it-went-below");
    // (By the button that's due, as anybody would.)
    await go(tab);
    await p.getByText(/^Answer \d questions$/).first().click();
    await there("[data-story-card]");
    await p.waitForTimeout(1500);
    await shot("7-a-card");
    for (let i = 0; i < 2; i++) {
      await p.locator('[data-story-card] [data-say="yes"]').click();
      await p.waitForTimeout(700);
    }
    await shot("8-a-card-further-on");
    for (const v of ["no", "yes", "no"]) {
      await p.locator(`[data-story-card] [data-say="${v}"]`).click().catch(() => {});
      await p.waitForTimeout(700);
    }
    await shot("9-the-five");
    await go(`/show/${SHOW}`, 2500);
    await shot("10-tonight");
    // DRAWN, not built: what an episode could suggest, under how everybody's doing (PLAN-story-games.md, "After an episode"). Put on the page here so it's seen in place; the app has none of it.
    if (arg("offers")) {
      const [count, guess, face] = arg("offers").split("|");
      await go(tab, 2500);
      await p.evaluate(
        ([count, guess, src]) => {
          const at = [...document.querySelectorAll("h2")].find((h) => /what.s on/i.test(h.textContent))?.closest("section") ?? null;
          const x = '<button type="button" aria-label="Put it away" style="width:44px;height:44px;display:grid;place-items:center;flex:none;color:var(--muted-foreground);font-size:22px;line-height:1">×</button>';
          const btn = (w) => `<span style="display:grid;place-items:center;height:44px;flex:1;border-radius:3px;background:rgb(255 255 255/.1);font-weight:700;font-size:15px">${w}</span>`;
          const small = (w) => `<span style="font-size:13px;color:var(--muted-foreground)">${w}</span>`;
          const box = document.createElement("section");
          box.id = "drawn-offers";
          box.style.cssText = "margin-top:28px;display:grid;gap:6px";
          box.innerHTML = `
            <div style="background:var(--card);border-radius:4px;overflow:hidden;display:flex">
              <img src="${src}" alt="" style="width:72px;object-fit:cover;object-position:50% 18%">
              <div style="flex:1;min-width:0;padding:10px 0 12px 12px"><div style="display:flex;align-items:flex-start"><div style="flex:1;padding-top:3px">${small("A guess for the season")}<b style="display:block;font-size:17px;line-height:1.2;margin-top:2px">${guess}</b></div>${x}</div>
              <div style="display:flex;gap:6px;margin-top:8px;padding-right:12px">${btn("Yes")}${btn("No")}</div></div>
            </div>
            <div style="background:var(--card);border-radius:4px;display:flex;align-items:center;padding:8px 0 8px 14px;gap:10px"><div style="flex:1;min-width:0">${small("Count next time")}<b style="display:block;font-size:17px;line-height:1.2;margin-top:2px">${count}</b></div><span style="display:grid;place-items:center;height:44px;padding:0 16px;border-radius:3px;background:rgb(255 255 255/.1);font-weight:700;font-size:15px">Count it</span>${x}</div>`;
          at?.parentElement?.insertBefore(box, at);
          box.scrollIntoView({ block: "center" });
        },
        [count, guess, face]
      );
      await p.waitForTimeout(800);
      await shot("11-two-offers-drawn");
    }
  } finally {
    await b?.close?.().catch(() => {});
    if (game) await q("DELETE FROM leagues WHERE id = $1", [game]);
    await q("DELETE FROM story_questions WHERE season_id = $1 AND dropped_at IS NULL", [SHOW]);
    await q("DELETE FROM story_sets WHERE season_id = $1", [SHOW]);
    if (kept.length) await q("UPDATE story_questions SET dropped_at = NULL WHERE id = ANY($1::uuid[])", [kept.map((x) => x.id)]);
    if (aside.length) await q("UPDATE leagues SET deleted_at = NULL WHERE id = ANY($1::uuid[])", [aside.map((x) => x.id)]);
    await q("DELETE FROM show_follows WHERE season_id = $1 AND user_id <> ALL($2::text[])", [SHOW, follows.map((f) => f.user_id)]);
    for (const f of follows) await q("UPDATE show_follows SET seen_through = $3, keep_up = $4, following = $5 WHERE user_id = $1 AND season_id = $2", [f.user_id, SHOW, f.seen_through, f.keep_up, f.following]);
    await q("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await db.end();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
