// Dev-only: the front page that opens onto the lobbies, a show's lobbies, a football game's and a lobby (docs/PLAN-lobbies.md; src/front2/first, src/new/lobbies), gone through as a stranger with a thumb, and a
// picture of each. `walk` and `own` join one, as anybody would, so a made-up account and its seat are in that database until it's done: it takes out whoever walked in while it ran.
//
//   node scripts/play/build.js && BASE=http://localhost:3000 node scripts/dev-test/look-lobbies.js [--size=412x760,360x640,320x568] [--only=front,show,dots,later,soon,door,private,watch,match,walk,own,story,signed] [--out=.ui-atlas/lobbies]
//        talk (not among the defaults): a public lobby's watch along with nine more in it and Reddit's talk kept, somebody new in it, what they tap, and its end. Needs its stand-in Reddit answered (serve-routes.js --pages, or page-here.js)
//        [--season=survivor:51] [--airing=below-deck:13] [--user=zt_x --pass=...: `signed`]
//
// Needs the app on $BASE, .play built beside it, and a local database with those seasons and migration 0546. A football game is on it where the app's rooms are up: ROOMS_URL and ROOMS_ON_FILE to a stand-in's (--rooms=8797 is one, with 128 in every game, or --here=2) say so. Says of every page: words cut off, anything sideways, targets
// under 44 px, how far anything moved as it loaded, errors; of the front page, when its first paint was. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const along = require("./show-where");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SIZES = arg("size", "412x760").split(",").map((s) => s.split("x").map(Number));
const ONLY = arg("only", "front,show,later,soon,door,private,watch,match,walk,switch,own,story").split(",");
const OUT = path.resolve(arg("out", ".ui-atlas/lobbies"));
const BASE = process.env.BASE || "http://localhost:3000";
let bad = 0;
const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw).slice(0, 700)}`}`), is);

const seen = (page) =>
  page.evaluate(() => {
    const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest("[aria-hidden=true], [hidden], .y-part, .y-bar, .y-steps, .y-ways, .k-sr");
    const box = (e) => e.getBoundingClientRect();
    const all = [...document.querySelectorAll("main *, header *, .l-first *")].filter((e) => shown(e) && box(e).top < innerHeight && box(e).width);
    const words = all.filter((e) => !e.closest(".l-turns")).filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    return {
      wide: document.documentElement.scrollWidth - innerWidth,
      cut: words.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible" && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 40)),
      // (Words past the box that clips them: a row's, a poster's.)
      past: words.filter((e) => { const c = e.closest("a, button, h1, .l-sync, .l-foot"); return c && box(c).right <= innerWidth + 1 && (box(e).right > box(c).right + 1 || box(e).bottom > box(c).bottom + 2); }).map((e) => e.textContent.trim().slice(0, 40)),
      // Words on other words, in the one row or the one page's head.
      on: words.flatMap((a, i) => words.slice(i + 1).filter((b) => !a.contains(b) && !b.contains(a) && a.closest("a, button, .l-sync, main > div") === b.closest("a, button, .l-sync, main > div")).filter((b) => { const [p, q] = [box(a), box(b)]; return Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4; }).map((b) => [a.textContent.trim().slice(0, 24), b.textContent.trim().slice(0, 24)])).slice(0, 5),
      // (Off the side where nothing scrolls to it: the page itself doesn't get wider where its own box clips it.)
      off: all.filter((e) => /^(BUTTON|A|H1|H2|P)$/.test(e.tagName) && box(e).right > innerWidth + 1 && (() => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return false; return true; })()).map((e) => e.textContent.trim().slice(0, 40)),
      small: [...document.querySelectorAll("a, button, input")].filter((e) => shown(e) && box(e).height && (box(e).height < 35.5 || box(e).width < 38) && !["::after", "::before"].some((p) => ((s) => s.content !== "none" && s.position === "absolute" && box(e).height - parseFloat(s.top) - parseFloat(s.bottom) >= 38)(getComputedStyle(e, p))) && !e.closest("[data-two-way]") && !(e.matches("input") && box(e.closest("label") ?? e).height >= 44)).map((e) => `${e.textContent.trim().slice(0, 24)} ${Math.round(box(e).width)}x${Math.round(box(e).height)}`),
      what: (window.__cls ?? 0) < 0.02 ? undefined : window.__what,
      moved: Number((window.__cls ?? 0).toFixed(3)),
      paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    };
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // The rooms, stood in for: what the app asks them, and how many are in each of tonight's games.
  const port = Number(arg("rooms", "0"));
  const rooms = port ? require("http").createServer((q, r) => r.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*" }).end(JSON.stringify({ on: true, games: Object.fromEntries((arg("events", "401873155")).split(",").map((e) => [e, { n: Number(arg("here", "128")), faces: [] }])) }))).listen(port) : null;
  const { Pool } = require("pg");
  const url = process.env.AUTH_DATABASE_URL ?? "";
  if (!/@localhost[:/]/.test(url)) throw new Error("a database on this PC, never the real one");
  const pool = new Pool({ connectionString: url });
  const season = async (said) => ((s) => pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", s))(said.split(":")).then((r) => r.rows[0]?.id ?? (() => { throw new Error(`no ${said} here`); })());
  const [over, airing] = [await season(arg("season", "survivor:51")), await season(arg("airing", "below-deck:13"))];

  // Reddit, stood in for, where its talk's looked at: the night's thread, and what people said in it.
  const reddit = ONLY.includes("talk") ? await require("./fake-reddit").start({ threads: [], comments: {} }) : null;
  const kept = [];
  const t0 = (await pool.query("SELECT now() AS t")).rows[0].t;
  for (const [width, height] of SIZES) {
    const at = `${width}x${height}`;
    const t = await open({ width, height, motion: "on", ...(reddit ? { headers: { "x-gys-reddit": reddit.url } } : {}), ...(ONLY.includes("signed") ? { user: arg("user"), pass: arg("pass") } : {}) });
    const { page } = t;
    // What's asked for and refused while they're nobody: a page that asks who somebody is only of somebody. (Once they've joined one they have an account.)
    const refused = [];
    page.on("response", (r) => r.status() === 401 && refused.push(new URL(r.url()).pathname));
    page.setDefaultTimeout(12_000);
    // (A robot isn't counted either, by what its browser calls itself: server/steps.ts.)
    await (await page.context().newCDPSession(page)).send("Network.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36" });
    /** One part of it failing is said, and the rest is still looked at. */
    const part = async (name, run) => ONLY.includes(name) && (await run().catch(async (e) => (await page.screenshot({ path: path.join(OUT, `stopped-${name}.png`) }).catch(() => {}), ok(false, `${at} ${name}: it ran to its end`, `${page.url()} ${e.message.split("\n").slice(0, 3).join(" ")}`))));
    await page.addInitScript(() => {
      // (A browser a program's driving isn't counted, lib/step.ts: this one says it's a person's, so the counting's looked at too.)
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
      // Sending a link: they picked somebody, and it went.
      navigator.share = async () => {};
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && ((window.__cls += e.value), (window.__what = [...(window.__what ?? []), ...e.sources.map((s) => `${e.value.toFixed(3)} ${s.node?.nodeName} ${(s.node?.textContent ?? "").slice(0, 30)} ${Math.round(s.previousRect.y)}>${Math.round(s.currentRect.y)}`)].slice(-6))))).observe({ type: "layout-shift", buffered: true });
    });
    const shot = async (name, full = false) => page.screenshot({ path: path.join(OUT, `${name}${at === "412x760" ? "" : `-${at}`}.png`), fullPage: full });
    const look = async (name, to, full = false) => {
      if (to) await page.goto(`${BASE}${to}`, { waitUntil: "load" });
      await page.waitForTimeout(1400);
      const s = await seen(page);
      ok(s.wide <= 0 && !s.cut.length && !s.past.length && !s.on.length && !s.small.length && !s.off.length && s.moved < 0.02, `${at} ${name}: nothing cut, sideways, on anything else or too small, and nothing moved${name === "front" ? ` (first paint ${s.paint} ms here)` : ""}`, s);
      await shot(name);
      if (full) await shot(`${name}-whole`, true);
      return s;
    };
    const show = `/lobbies/show/${over}`;
    // (A development server puts a page together the first time it's asked for: that isn't what's measured.)
    for (const to of ["/front", show, `${show}/few`]) await page.goto(`${BASE}${to}`, { waitUntil: "load" });
    await part("front", async () => {
      await look("front", "/front");
      ok((await page.locator(".l-poster:visible").count()) > 3 && (await page.locator(".l-row:visible").count()) >= 2, `${at} front: posters, and two lobbies at least`);
      const foot = await page.evaluate(() => [...document.querySelectorAll("#hero [data-way]")].map((e) => Math.round(e.getBoundingClientRect().bottom)));
      // (A phone smaller than 360 by 640 is shown the page at that size, whole and a little smaller: front2/yours/fit.js.)
      const tall = await page.evaluate(() => innerHeight);
      ok(foot.length === 2 && foot.every((y) => y <= tall), `${at} front: both buttons on the first screen`, foot);
      // What the page was asked for by name, whole in the first view at any size: the comments in sync, over the buttons; and every poster says what it is, in the two lines it has.
      const first = await page.evaluate(() => ({ sync: Math.round(document.querySelector(".l-sync").getBoundingClientRect().bottom), foot: Math.round(document.querySelector(".l-foot").getBoundingClientRect().top), art: Math.round(document.querySelector(".l-art").getBoundingClientRect().height), under: [...document.querySelectorAll(".l-row:not([hidden]) .l-says b")].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent), unsaid: [...document.querySelectorAll(".l-posters .l-poster")].filter((p) => { const [a, b] = [p, p.querySelector(".l-is")].map((x) => x.getBoundingClientRect()); return !p.querySelector(".l-is b")?.textContent || b.height > 34.5 || [...p.querySelectorAll(".l-is b, .l-is small")].some((x) => x.scrollWidth > a.width + 1); }).map((p) => p.dataset.name) }));
      ok(first.sync <= first.foot && !first.unsaid.length && !first.under.length, `${at} front: Reddit in sync is over the buttons, and every poster's name is whole under it, every lobby's clear of Join (${first.art} px of picture)`, first);
      await page.locator('[data-way="make"]').click();
      await page.waitForTimeout(500);
      await shot("front-private");
      await page.locator("#l-look").fill("surv");
      await page.waitForTimeout(200);
      ok((await page.locator(".l-grid .l-poster:visible").first().getAttribute("href"))?.endsWith("with=friends"), `${at} front: Create a private lobby, and a show there is one with friends`);
      await page.goBack();
      ok(await page.locator(".l-sheet").isHidden(), `${at} front: the phone's Back shuts it`);
      await page.evaluate(() => scrollTo(0, innerHeight * 1.0));
      await page.waitForTimeout(1200);
      await shot("front-below");
    });
    await part("show", async () => {
      await look("show", show, true);
      // An episode by its day as well as its number: in its square, whole over its lobbies, and on its door.
      const { rows } = await pool.query("SELECT air_at AS at FROM season_air_dates WHERE season_id = $1 AND number = 4", [over]).catch(() => ({ rows: [] }));
      const said = rows[0]?.at ? new Date(rows[0].at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null;
      await page.locator('[data-ep="4"]').click();
      await page.waitForTimeout(500);
      const [square, whole] = [await page.locator('[data-ep="4"]').innerText(), await page.locator("[data-date]").innerText()];
      ok(/^4\s+[A-Z][a-z]{2} \d+$/.test(square) && (!said || square.includes(said)) && whole.includes(square.split(/\s+/).slice(1).join(" ")) && /\d{4}$/.test(whole), `${at} show: Episode 4 by its day (${whole})`, { square, whole, said });
      await shot("show-dates");
    });
    // A dot at the foot of Join for each real person in one, and not a word of it. Made-up people sit in two of Episode 6's; they're taken out again. (Asked for by name: --only=dots.)
    await part("dots", async () => {
      const ids = [];
      try {
        const sits = async (kind, n) => {
          const { rows: [l] } = await pool.query("INSERT INTO lobbies (season_id, episode, kind, n, seats) VALUES ($1, 6, $2, 1 + (SELECT COALESCE(max(n), 0) FROM lobbies WHERE season_id = $1 AND episode = 6 AND kind = $2), 10) RETURNING id", [over, kind]);
          for (let i = 0; i < n; i++) {
            const id = `zt-dots-${kind}-${i}`;
            ids.push(id);
            await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Sam', $1 || '@example.test', false, now(), now())`, [id]);
            await pool.query("INSERT INTO lobby_seats (lobby_id, user_id, season_id, episode, kind, name, colour, face) VALUES ($1, $2, $3, 6, $4, $5, '#5089c9', 'curly.round.dot.smile')", [l.id, id, over, kind, `Quick ${i}`]);
          }
          return l.id;
        };
        const made = [await sits("see", 1), await sits("few", 5)];
        await look("show-dots", `${show}?episode=6`);
        const is = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-lobby]")].map((r) => [r.dataset.lobby, r.querySelectorAll("[data-dots] i").length])));
        ok(is.see === 1 && is.few === 4 && is.pot === 0, `${at} dots: one, four for five of them, and none where nobody is`, is);
        ok((await page.locator("[data-dots]:not([aria-hidden=true])").count()) === 0 && !/people/i.test(await page.locator('[data-lobby="few"]').innerText()), `${at} dots: nothing says what they are`);
        await pool.query("DELETE FROM lobbies WHERE id = ANY($1::uuid[])", [made]);
      } finally {
        await pool.query("DELETE FROM lobby_seats WHERE user_id = ANY($1::text[])", [ids]);
        await pool.query('DELETE FROM "user" WHERE id = ANY($1::text[])', [ids]);
      }
    });
    await part("later", () => look("tonight", `/lobbies/show/${airing}`, true));
    await part("door", async () => { for (const k of ["see", "few", "pot"]) await look(`lobby-${k}`, `${show}/${k}`); });
    await part("private", () => look("private", `${show}/few?with=friends`));
    await part("watch", () => look("lobby-watch", `${show}/watch`));
    await part("soon", () => look("lobby-soon", `${show}/trivia`));
    await part("match", async () => {
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      const href = await page.evaluate(() => document.querySelector('.l-poster[data-k="sport"]')?.getAttribute("href") ?? null);
      if (ok(!!href, `${at} a football game's on the front page today`)) await look("match", href, true);
    });
    /** Into a public lobby of a kind on an episode, as whoever this phone is: what the picks page says, then as many picked as it asks for. */
    /** That a picks page gives nothing away. */
    const tells = async (kind, ep) => {
      // What a picks page is answered with says nothing of its episode: no results, everybody in it told alike, nobody else's picks or points, and what there is to go by ends at the one before (whose own counts
      // are lobby-form-check.js's to hold).
      const id = new URL(page.url()).pathname.split("/").pop();
      const l = await page.evaluate((x) => fetch(`/api/lobbies/${x}`).then((r) => r.json()), id);
      const told = new Set(l.people.map((p) => Object.keys(p).sort().join()));
      const html = await page.evaluate(() => fetch(location.href).then((r) => r.text()));
      const upTo = [...html.matchAll(/\\?"through\\?":(\d+)/g)].map((m) => Number(m[1]));
      ok(l.results === null && told.size === 1 && !l.who.some((w) => !w.you && (w.points != null || w.place != null || w.picks)) && upTo.length > 0 && upTo.every((n) => n === ep - 1), `${at} ${kind}: nothing it's answered with says a word of Episode ${ep}`, { results: l.results, told: [...told], upTo });
    };
    const joined = async (kind, ep) => {
      await page.goto(`${BASE}${show}/${kind}?episode=${ep}`, { waitUntil: "load" });
      await page.waitForFunction(() => /As Quick|Back in/.test(document.querySelector('[data-next="join"]')?.textContent ?? ""), null, { timeout: 8000 }).catch(() => ok(false, `${at} ${kind}: who they'd be is said on Join`));
      await page.locator('[data-next="join"]').click();
      await page.waitForSelector(`[data-picking="${kind}"]`, { timeout: 60_000 });
      await page.waitForTimeout(700);
      await tells(kind, ep);
    };
    /** What's been counted of this visit (lib/steps.ts), in order, and that the server has it. */
    const counted = async (want, what) => {
      await page.waitForTimeout(800);
      const v = JSON.parse((await page.evaluate(() => sessionStorage.getItem("gys.visit"))) ?? "{}");
      // (Written a few seconds at a time.)
      for (let i = 0; v.id && i < 20 && (await pool.query("SELECT count(DISTINCT step)::int AS n FROM step_visits WHERE visit = $1", [v.id])).rows[0].n < v.said.length; i++) await page.waitForTimeout(500);
      const said = (v.said ?? []).map((x) => x.split(" ")[0]);
      const at_ = want.map((x) => said.indexOf(x));
      const kept_ = v.id ? (await pool.query("SELECT steps FROM (SELECT visit, array_agg(DISTINCT step) AS steps FROM step_visits WHERE visit = $1 GROUP BY 1) x", [v.id])).rows[0]?.steps ?? [] : [];
      ok(at_.every((i, k) => i >= 0 && (!k || i > at_[k - 1])) && want.every((x) => kept_.includes(x)), `${at} ${what}: how far they got is counted, a step at a time`, { said, kept: kept_ });
      if (v.id) await pool.query("DELETE FROM step_visits WHERE visit = $1", [v.id]);
    };
    const choose = async (kind) => {
      if (kind === "see") for (const q of await page.locator("[data-ask]").all()) await q.locator("[data-say]").first().click();
      else for (let i = 0; i < (kind === "few" ? 3 : 1); i++) await page.locator("[data-cast]").nth(i * 2).click();
      await page.waitForTimeout(900);
    };
    await part("walk", async () => {
      // As somebody of seventy-five would: a show's picture, a game on it, Join, three faces, Start; the episode with everybody's comments; and how they did. And Back, on the way, to where they came from.
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      await page.evaluate(() => sessionStorage.clear());
      await page.reload({ waitUntil: "load" });
      // (page-here.js has no front page to start from: from the show's own list, there.)
      if (await page.locator(".l-posters").count()) await page.locator(`.l-poster[href*="${over}"]`).first().click();
      else await page.goto(`${BASE}${show}`, { waitUntil: "load" });
      await page.waitForSelector("[data-lobbies]");
      await page.locator('[data-ep="3"]').click();
      await page.waitForTimeout(700);
      ok(/episode=3/.test(page.url()), `${at} walk: another episode, and its address says so`, page.url());
      await page.locator('[data-lobby="few"]').click();
      await page.waitForSelector("[data-lobby-door]");
      const door = await page.locator("main").innerText();
      ok(/Fantasy\sPick\s3/i.test(door) && /Episode 3 · [A-Z][a-z]{2} \d+/.test(door) && (await page.locator("[data-bots]").count()) === 1, `${at} walk: Fantasy Pick 3 on that episode, and it says there are bots over Join`, door.slice(0, 200));
      const join = await page.locator('[data-next="join"]').boundingBox();
      ok(join.y + join.height <= height, `${at} walk: Join's on the first screen`, join);
      ok((await page.locator("[data-how-you-score] li").count()) >= 4, `${at} walk: how you score, seen without a tap`);
      await page.locator("[data-scoring-open]").click();
      await page.waitForSelector("[data-all-scoring]");
      await page.waitForTimeout(500);
      await shot("scoring");
      ok((await page.locator("[data-moment]").count()) > 6, `${at} walk: all scoring, in the app's own bars`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      ok(!refused.length, `${at} walk: nothing's been asked for that a stranger's refused`, refused);
      await page.locator('[data-next="join"]').click();
      await page.waitForSelector("[data-picking]", { timeout: 60_000 });
      const within = page.url();
      ok(/\/lobbies\/[0-9a-f-]{36}$/.test(within), `${at} walk: Join went into the lobby, on its picks`, within);
      await look("picks");
      await tells("few", 3);
      ok((await page.evaluate(() => ((u) => [...(u?.children ?? [])].filter((x) => x.getBoundingClientRect().bottom <= u.getBoundingClientRect().bottom + 1).length)(document.querySelector("[data-what-scores]")))) >= 2, `${at} walk: what scores, on the picks page itself`);
      ok((await page.locator("[data-under]").count()) > 10, `${at} walk: points an episode so far under each face`);
      await page.locator('[data-two-way="stats"]').click();
      await page.waitForTimeout(500);
      await shot("picks-stats");
      // The i's at the corner of the face, not over it, and still a thumb's.
      const i = await page.evaluate(() => {
        const b = document.querySelector("[data-by-numbers] [data-who]");
        const [m, f, t] = [b.firstElementChild, b.closest("[role=row]").querySelector("[data-open-row] img, [data-open-row] > span:nth-child(2)"), b].map((x) => x.getBoundingClientRect());
        return { over: (Math.max(0, Math.min(m.right, f.right) - Math.max(m.left, f.left)) * Math.max(0, Math.min(m.bottom, f.bottom) - Math.max(m.top, f.top))) / (f.width * f.height), thumb: Math.min(t.width, t.height) };
      });
      ok(i.over < 0.16 && i.thumb >= 44, `${at} walk: the i covers little of their face, and it's a thumb's`, i);
      // Who's this? The i on a face in it: their card, as it was before the episode, with the way to pick them.
      await page.locator("[data-by-numbers] [data-who]").first().click();
      await page.waitForFunction(() => ([...document.querySelectorAll("[role=dialog]")].pop()?.innerText.length ?? 0) > 120, null, { timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(700);
      await shot("picks-card");
      const card = await page.locator("[role=dialog]").last().innerText();
      ok(/Ep(isode)?\s*2/i.test(card) && !/Ep(isode)?\s*(3|4|5|6|7|8|9|1\d)\b/i.test(card), `${at} walk: somebody's card from there, and nothing on it of Episode 3 or after`, card.slice(0, 500));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      await page.locator('[data-two-way="faces"]').click();
      await page.locator("[data-back]").click();
      await page.waitForSelector("[data-lobbies]");
      await page.waitForTimeout(700);
      ok(/episode=3/.test(page.url()) && /You’re in/.test(await page.locator('[data-lobby="few"]').innerText()), `${at} walk: Back to the list, on the same episode, and it says You're in`, page.url());
      await shot("show-in");
      await page.locator('[data-lobby="few"]').click();
      await page.waitForSelector("[data-picking]");
      // Out of it, and in again: the list says Join, as if they'd never been.
      await page.locator("[data-leave]").scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await shot("leave");
      await page.locator("[data-leave]").click();
      await page.waitForSelector("[data-lobbies]");
      await page.waitForFunction(() => /Join/.test(document.querySelector('[data-lobby="few"]')?.innerText ?? ""), null, { timeout: 8000 }).catch(() => {});
      ok(/episode=3/.test(page.url()) && /Join/.test(await page.locator('[data-lobby="few"]').innerText()), `${at} walk: Leave, and it's there to join again`, await page.locator('[data-lobby="few"]').innerText());
      await shot("show-left");
      await page.locator('[data-lobby="few"]').click();
      await page.waitForSelector("[data-lobby-door]");
      await page.locator('[data-next="join"]').click();
      await page.waitForSelector("[data-picking]", { timeout: 60_000 });
      // (Joining's a whole load: a tap before the page is awake is nobody's.)
      await page.waitForTimeout(1200);
      await choose("few");
      await shot("picked");
      ok(/Start Episode 3/i.test(await page.locator('[data-next="begin"]').innerText()), `${at} walk: three picked, and Start`);
      await page.locator('[data-next="begin"]').click();
      await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 });
      ok((await page.locator("[data-leave]").count()) === 0, `${at} walk: started, and there's no leaving it`);
      await page.waitForTimeout(6000);
      const watch = await page.evaluate(() => ({ clock: Number(document.querySelector("[data-watch-clock]")?.dataset.watchClock), typed: document.querySelectorAll("[data-watch-say], [data-watch-bar] form, form[data-watch-bar]").length, yours: document.querySelectorAll("[data-night] img, [data-night] b").length, here: document.querySelector("[data-lobby-here]")?.textContent ?? "" }));
      ok(watch.clock >= 3 && watch.clock < 60, `${at} walk: the clock's running from the start`, watch);
      ok(!watch.typed && watch.yours >= 4 && /Just you|\d+\s*watching/.test(watch.here), `${at} walk: nowhere to type, their three over the talk, and how many are here`, watch);
      await shot("watching");
      // Twenty minutes in, by its own clock: there are comments, and one's taken down.
      await along.set(page, "20:00");
      await page.waitForTimeout(700);
      const line = page.locator("[data-reddit-id]").last(); // (the newest: the first may be under the ones above it, or going)
      // (Only where this database has kept any of it.)
      const any = (await pool.query("SELECT 1 FROM reddit_comments LIMIT 1")).rowCount;
      if (any && ok(await line.waitFor({ timeout: 25_000 }).then(() => true, () => false), `${at} walk: Reddit's comments, at their moment`)) {
        await page.waitForTimeout(1200);
        await shot("watching-comments");
        const id = await line.getAttribute("data-reddit-id");
        await page.locator(`[data-reddit-id="${id}"]`).click();
        await page.locator(`[data-take-down="${id}"]`).click();
        await page.waitForTimeout(600);
        ok((await page.locator(`[data-reddit-id="${id}"]`).count()) === 0, `${at} walk: Take it down, and it's gone`);
      }
      // (The word that it's down comes and goes over the page: once it's gone, so it isn't counted as something moving.)
      await page.getByText("Taken down", { exact: true }).waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
      // (What moved in the watch along, as a line of it was taken down, isn't the next page's.)
      await page.evaluate(() => (window.__cls = 0));
      // (To the end of it, by the clock; then one button to how they did.)
      await along.over(page);
      await page.locator("[data-results]").click();
      await page.waitForSelector("[data-went]", { timeout: 60_000 });
      await look("went");
      ok(/points?/i.test(await page.locator("main").innerText()) && (await page.locator("[data-yours]").count()) === 3 && (await page.locator("[data-at]").count()) >= 5, `${at} walk: it ended, and there's how they did`);
      await page.locator('[data-next="keep"]').click();
      await page.waitForSelector("[data-keep]");
      await look("keep");
      const name = `ztlook${Date.now().toString(36).slice(-6)}`;
      await page.locator("#you-name").fill(name);
      await page.locator("#keep-pass").fill("torch-9-snuffed");
      await page.locator('[data-next="kept"]').click();
      await page.waitForFunction(() => document.querySelector("[data-went]") && !document.querySelector('[data-next="keep"]'), null, { timeout: 30_000 }).catch(() => {});
      ok((await page.locator('[data-next="on"]').count()) === 1 && (await page.locator('[data-next="keep"]').count()) === 0, `${at} walk: kept, and on to the next`);
      await shot("kept");
      kept.push(name);
      await counted(["lobby.front", "lobby.show", "lobby.open", "lobby.join", "lobby.pick", "lobby.start", "lobby.finish", "account.see", "lobby.keep", "account.password"], "walk");
      // An account now, so Games is theirs, with a way back in; and the front page asks nobody with one to sign up.
      await look("games", "/games", true);
      ok((await page.locator("[data-open-lobbies] [data-lobby]").count()) >= 1 && (await page.locator("[data-all-lobbies]").getAttribute("href")) === "/front", `${at} games: a way to the lobbies`);
      const on = await page.locator("[data-open-lobbies] [data-lobby]").allInnerTexts();
      ok(on.every((x) => /, \S+ \d+\s*(\n|$)/.test(x) || /\S at \S/.test(x)), `${at} games: each says its show and which episode`, on);
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      ok((await page.locator(".k-ways a").allInnerTexts()).join() === "Games", `${at} front, signed in: back to Games, and no Sign up`);
      // The other two, on another episode, to their ends.
      for (const [kind, ep] of [["pot", 4], ["see", 5]]) {
        await joined(kind, ep);
        await look(`picks-${kind}`);
        await choose(kind);
        await page.locator('[data-next="begin"]').click();
        await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 });
        await page.waitForTimeout(1200);
        if (kind === "see") await shot("watching-see");
        await page.locator('button[aria-label="Leave the watch along"]').click();
        await page.waitForSelector('[data-next="finish"]', { timeout: 30_000 });
        if (kind === "pot") await look("between");
        await page.locator('[data-next="finish"]').click();
        await page.waitForSelector("[data-went], [data-what-happened]", { timeout: 30_000 });
        await look(`went-${kind}`);
        if (kind === "pot") {
          // The episode's other games have closed to them: said on their rows, and at a door, with the way back to the one they played.
          await page.goto(`${BASE}${show}?episode=${ep}`, { waitUntil: "load" });
          await page.waitForSelector("[data-started]", { timeout: 8000 }).catch(() => {});
          ok((await page.locator("[data-started]").count()) === 2, `${at} walk: the episode's other two say Started`, await page.locator("[data-lobby]").allInnerTexts());
          await shot("show-started");
          await page.goto(`${BASE}${show}/few?episode=${ep}`, { waitUntil: "load" });
          await page.waitForSelector("[data-shut]", { timeout: 8000 }).catch(() => {});
          ok((await page.locator('[data-next="theirs"]').count()) === 1 && (await page.locator('[data-next="join"]').count()) === 0, `${at} walk: and there's no Join at their doors`);
          await shot("lobby-started");
        }
      }
    });
    await part("talk", async () => {
      // Nine more who've been through it, what they tapped at their moments, and Reddit's talk of the night.
      const N = 3, MIN = 60_000, was = Date.parse(await page.evaluate((u) => fetch(u).then((r) => r.json()).then((x) => x.episode.airAt), `/api/lobbies?season=${over}&episode=${N}`));
      const SAID = ["Oh this is going to be good", "I had that wrong all week", "Who let them near the fire", "Nobody's sleeping tonight", "He's so calm about it", "My dog just left the room", "That was quick", "I'd have said nothing", "They know. They all know", "Best episode so far, easily", "Wait, go back", "I need a snack for this"];
      let unsaid = null;
      const clear = async () => {
        await pool.query("DELETE FROM reddit_threads WHERE id = 'ztlook'");
        await pool.query(`DELETE FROM "user" WHERE id LIKE 'zt-look-%'`);
        if (unsaid) await pool.query("UPDATE shows SET subreddit = NULL WHERE id = $1 AND subreddit = 'zt_look'", [unsaid]);
      };
      await clear();
      try {
        const { rows: [{ show, name, number }] } = await pool.query("SELECT s.id AS show, s.name, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [over]);
        // (Where its own subreddit isn't set here, it has one while this runs.)
        unsaid = (await pool.query("UPDATE shows SET subreddit = 'zt_look' WHERE id = $1 AND subreddit IS NULL RETURNING id", [show])).rows[0]?.id ?? null;
        const { rows: [{ sub }] } = await pool.query("SELECT subreddit AS sub FROM shows WHERE id = $1", [show]);
        reddit.threads.splice(0, Infinity, { sub: sub.split(",")[0].trim(), id: "ztlook", title: `${name} ${number} | E${N} | Eastern Time Discussion`, created: was - 15 * MIN });
        reddit.comments.ztlook = Array.from({ length: 420 }, (_, k) => ({ at: was + (k + 1) * 11_000, score: 3 + (k * 37) % 290, body: SAID[(k * 5) % SAID.length] }));
        await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified") SELECT 'zt-look-' || i, 'ZT ' || i, 'zt-look-' || i || '@example.invalid', false FROM generate_series(1, 9) i`);
        await pool.query("INSERT INTO lobby_cheers (user_id, season_id, episode, at_ms, emoji) SELECT 'zt-look-' || i, $1, $2, ((3 + k * 2.4) * 60000 + i * 700)::int, (ARRAY['😂','😱','👏','🔥','😭'])[1 + (k + i / 4) % 5] FROM generate_series(1, 9) i, generate_series(0, 24) k WHERE (i + k) % 3 > 0", [over, N]);
        await joined("few", N);
        await choose("few");
        await page.locator('[data-next="begin"]').click();
        await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 });
        await page.waitForTimeout(3000);
        await shot("talk-new");
        await along.set(page, "20:00");
        await page.locator("[data-reddit-id]").last().waitFor({ timeout: 20_000 }).catch(() => {});
        await page.waitForTimeout(6000);
        await shot("talk");
        const [lines, cheers] = [await page.locator("[data-reddit-id]").count(), await page.locator("[data-cheers]").count()];
        ok(lines > 3 && cheers > 0, `${at} talk: Reddit's lines and what the others tapped, at their moments`, { lines, cheers, told: await page.evaluate((u) => fetch(u).then((r) => r.text()).then((x) => x.slice(0, 300)), `/api/lobbies/cheers?season=${over}&episode=${N}&from=0&to=1200000`) });
        ok(!(await page.locator("[data-watch-bar], form[data-watch-bar]").count()), `${at} talk: nowhere to type`);
        // Two taps quickly are one.
        const began = (await pool.query("SELECT now() AS t")).rows[0].t;
        await page.locator("[data-cheer]").first().dblclick();
        await page.waitForTimeout(1500);
        const mine = async () => (await pool.query("SELECT emoji, at_ms FROM lobby_cheers WHERE season_id = $1 AND episode = $2 AND user_id NOT LIKE 'zt-look-%' AND said_at >= $3", [over, N, began])).rows;
        ok((await page.locator("[data-cheer-mine]").count()) === 1 && (await mine()).length === 1, `${at} talk: an emoji tapped twice quickly is said once, with your face`, await mine());
        await shot("talk-mine");
        // Gone and back: theirs is where they tapped it, and what the others did from the start.
        const from = async () => page.evaluate(() => ({ cheers: [...document.querySelectorAll("[data-cheers]")].map((e) => Number(e.dataset.cheers)).slice(0, 2), mine: document.querySelectorAll("[data-cheer-mine]").length }));
        const before = await from();
        await page.reload({ waitUntil: "load" });
        await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 }).catch(() => {});
        await page.locator("[data-cheer-mine]").first().waitFor({ timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(2500);
        const after = await from();
        ok(after.mine === 1 && before.cheers.length > 1 && before.cheers[0] === after.cheers[0], `${at} talk: loaded again, theirs is still there, and the others' from the start`, { before, after });
        await shot("talk-again");
        await page.locator("[data-cheer-more]").click();
        await page.waitForTimeout(500);
        await shot("talk-more");
        await page.locator("[data-cheer-more]").click();
        await page.locator("[data-night]").first().click();
        await page.waitForTimeout(900);
        await shot("talk-yours");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(600);
        await along.pause(page);
        await shot("talk-paused");
        await along.go(page);
        await along.over(page);
        await page.waitForTimeout(1500);
        await shot("talk-ended");
        await page.locator("[data-results]").click();
        await page.waitForSelector("[data-went]", { timeout: 60_000 });
        await page.waitForTimeout(1500);
        await shot("talk-went");
      } finally {
        await clear();
      }
    });
    await part("story", async () => {
      // One our results can't answer for: what happened is asked first.
      await page.goto(`${BASE}/lobbies/show/${airing}/see?episode=${arg("story", "5")}`, { waitUntil: "load" });
      await page.waitForFunction(() => /As Quick/.test(document.querySelector('[data-next="join"]')?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
      await page.locator('[data-next="join"]').click();
      await page.waitForSelector("[data-picking]", { timeout: 60_000 });
      await page.waitForTimeout(700);
      await choose("see");
      await page.locator('[data-next="begin"]').click();
      await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 });
      await page.locator('button[aria-label="Leave the watch along"]').click();
      await page.waitForSelector('[data-next="finish"]', { timeout: 30_000 });
      await page.locator('[data-next="finish"]').click();
      await page.waitForSelector("[data-went], [data-what-happened]", { timeout: 30_000 });
      if (ok((await page.locator("[data-what-happened]").count()) === 1, `${at} story: What happened? comes first`)) {
        await look("what-happened");
        for (const q of await page.locator("[data-ask]").all()) await q.locator("[data-say]").first().click();
        await page.locator('[data-next="said"]').click();
        await page.waitForSelector("[data-went]", { timeout: 30_000 });
        await look("went-story");
        ok(/for now/.test(await page.locator("main").innerText()), `${at} story: what only they've said is for now`);
      }
    });
    // gameyourshow.com itself (docs/RELEASE-LOBBIES.md): the new page for a stranger, and for whoever's only walked into a lobby; the one before it with a file renamed; and the lobbies shut with another.
    await part("switch", async () => {
      await page.context().clearCookies();
      const NEW = /class="l-posters/;
      const root = await page.request.get(`${BASE}/`, { maxRedirects: 0 });
      const html = await root.text();
      ok(root.status() === 200 && NEW.test(html) && !/name="robots"/.test(html) && !root.headers()["x-robots-tag"], `${at} switch: "/" is the new front page, and may be found`, [root.status(), root.headers()["x-robots-tag"]]);
      ok(/noindex/.test((await page.request.get(`${BASE}/front`)).headers()["x-robots-tag"] ?? ""), `${at} switch: its other address says it's the same one`);
      ok((await (await page.request.get(`${BASE}/sitemap.xml`)).text()).split("/lobbies/show/").length > 1, `${at} switch: the shows with something open are in the sitemap`);
      const [file, away] = [path.resolve(arg("play", ".play"), "lobbies.html"), path.resolve(arg("play", ".play"), "lobbies.off")];
      fs.renameSync(file, away);
      try {
        const was = await (await page.request.get(`${BASE}/`)).text();
        ok(was.length > 50_000 && !NEW.test(was), `${at} switch: that file away, it's the one before`);
      } finally {
        fs.renameSync(away, file);
      }
      const off = process.env.LOBBIES_OFF_FILE;
      if (!off) return void console.log("  (LOBBIES_OFF_FILE isn't said, so the lobbies weren't shut)");
      fs.writeFileSync(off, "");
      try {
        await page.goto(`${BASE}${show}/few?episode=2`, { waitUntil: "load" });
        await page.waitForTimeout(900);
        await page.locator('[data-next="join"]').click();
        ok(await page.getByText("Lobbies are shut for a moment").waitFor({ timeout: 8000 }).then(() => true, () => false), `${at} switch: shut, Join says so`);
        await shot("lobby-shut");
      } finally {
        fs.rmSync(off, { force: true });
      }
      await page.locator('[data-next="join"]').click();
      await page.waitForSelector("[data-picking]", { timeout: 60_000 });
      await page.goto(`${BASE}/`, { waitUntil: "load" });
      await page.waitForURL(/\/front$/, { timeout: 15_000 }).catch(() => {});
      ok(/\/front$/.test(page.url()) && (await page.locator(".l-first").count()) > 0, `${at} switch: somebody who's only walked into one has the front page at "/" still`, page.url());
    });
    await part("own", async () => {
      // A stranger again: `walk` has just kept their score, and somebody with an account isn't asked their name.
      await page.context().clearCookies();
      await page.evaluate(() => (localStorage.clear(), sessionStorage.clear())).catch(() => {});
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE }).catch(() => {});
      // A private one: made by one phone, its link opened by another.
      await page.goto(`${BASE}${show}/few?with=friends`, { waitUntil: "load" });
      await page.locator("[data-name]").fill("Rose");
      await page.locator('[data-next="own"]').click();
      await page.waitForSelector("[data-link]", { timeout: 60_000 });
      const letters = await page.locator("[data-link]").getAttribute("data-link");
      ok(/^[B-Z]{4}$/.test(letters) && /[SV]/.test(letters), `${at} own: it has four letters of a lobby's`, letters);
      await look("private-in");
      const two = await open({ width, height, motion: "on" });
      two.page.setDefaultTimeout(12_000);
      await two.page.goto(`${BASE}/${letters}`, { waitUntil: "load" });
      await two.page.waitForSelector("[data-friends-door]");
      const said = await two.page.locator("main").innerText();
      ok(/Rose’s lobby/.test(said) && !/Bots/.test(said), `${at} own: the link says whose it is, with no bots in it`, said.slice(0, 200));
      await two.page.locator("[data-name]").fill("Dev");
      await two.page.waitForTimeout(700);
      await two.page.screenshot({ path: path.join(OUT, `private-door${at === "412x760" ? "" : `-${at}`}.png`) });
      await two.page.locator('[data-next="own"]').click();
      await two.page.waitForSelector("[data-lobby-in]", { timeout: 60_000 });
      ok((await two.page.locator('[data-seat="taken"]').count()) === 1, `${at} own: both of them in it, and nobody else`);
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("[data-lobby-in]");
      ok(/Dev/.test(await page.locator('[data-seat="taken"]').innerText()), `${at} own: by the name they typed, however soon they typed it`, await page.locator('[data-seat="taken"]').innerText());
      // Taken out by whoever runs it, they're told so at its link, and shown somewhere to play; the link's a new one.
      await page.locator('[data-next="send"]').click();
      await page.locator("[data-seat-tap]").click();
      await page.waitForSelector('[data-next="take-out"]');
      await page.waitForTimeout(500);
      await shot("take-out");
      await page.locator('[data-next="take-out"]').click();
      await page.waitForFunction((was) => document.querySelector("[data-link]")?.dataset.link !== was, letters, { timeout: 15_000 });
      await page.waitForTimeout(500);
      const fresh = await page.locator("[data-link]").getAttribute("data-link");
      ok((await page.locator('[data-seat="taken"]').count()) === 0, `${at} own: a tap on them, and they're out of it`);
      await shot("private-after");
      await counted(["private.make", "private.came", "private.send"], "own");
      await two.page.goto(`${BASE}/${fresh}`, { waitUntil: "load" });
      ok(fresh !== letters && (await two.page.locator("[data-taken-out]").count()) === 1 && (await two.page.locator('[data-next="open"]').count()) === 1, `${at} own: taken out, they're told, and there's somewhere to play`, { fresh, letters, said: await two.page.locator("body").innerText() });
      await two.page.screenshot({ path: path.join(OUT, `taken-out${at === "412x760" ? "" : `-${at}`}.png`) });
      await two.close();
    });
    // (The app's own frame asks for Home on every page of it, a stranger's too, and is told no: tune-in.tsx, long before these.)
    const errors = t.errors.filter((e) => !/401.*\/api\/me\/home|409.*\/api\/lobbies\/join|\/where\b.*(CORS|$)/.test(e)); // (A package's own rooms, which answer the site and not this PC.)
    // (Of a page that wasn't as the server drew it, the lines that weren't.)
    ok(!errors.length, `${at}: no errors`, errors.slice(0, 5).map((e) => (/hydrated/.test(e) ? `hydrated otherwise: ${e.split("\n").filter((x) => /^\s*[+-] {2,}/.test(x)).join(" | ").replace(/\s+/g, " ")}` : e)));
    await t.close();
  }
  if (["walk", "own", "story", "switch", "talk"].some((x) => ONLY.includes(x))) {
    const { rowCount } = await pool.query(`DELETE FROM "user" WHERE id IN (SELECT user_id FROM new_accounts WHERE way = 'lobby' AND made_at >= $1) OR username = ANY($2::text[])`, [t0, kept]);
    await pool.query("DELETE FROM lobbies l WHERE made_at >= $1 AND NOT EXISTS (SELECT 1 FROM lobby_seats s WHERE s.lobby_id = l.id)", [t0]);
    console.log(`  (${rowCount} who walked in, taken out again)`);
  }
  await pool.end();
  rooms?.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
