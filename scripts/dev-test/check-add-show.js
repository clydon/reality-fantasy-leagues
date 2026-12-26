/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Add to my shows (src/new/watching/add-it.tsx, welcome/how-far.tsx; the user, 2026-12-25: "so grandma knows"): the sheet on every kind of show, a picture of
// each, and what has to be true of it: what's over the name and on the yellow, the numbers, which season, hiding it, a double tap, a slow listing and none,
// the arrows, what's read aloud, and the couch's faces only where they may be seen.
//
//   node scripts/dev-test/check-add-show.js <a folder for the pictures> [--w=412] [--h=760] [--port=3161] [--only=real,kinds,...] [--shots]
//     real     real shows from the real TV listings, opened and never added (their own pictures)
//     kinds    a stand-in's: new today, thirty, a daily one of hundreds, one out with no picture and a long name, not started, a match
//     saves    a double tap adds once; what's saved; on your list after; hidden
//     slow     a listing that takes two seconds, one that doesn't answer, a picture that comes last
//     nohour   a service that gives days and no hour: Home, its week, its page, its episodes, and no hour said on any of them
//     places   a friend's shelf on Home, and a show's own page: who's standing where, and never somebody who hides it
//
// Its pages are this checkout's source (page-here.js): no build and no dev server. Three people of its own on a couch of theirs (zt_add_*), and shows with
// TVmaze ids 990201 to 990211, all taken out at the end. AUTH_DATABASE_URL has to be local. One browser at a time: run it through the turn queue.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Client } = require("pg");
const SHOTS = args.find((a) => !a.startsWith("--"));
if (!SHOTS) throw new Error("check-add-show.js <a folder for the pictures>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("A local database only");
const PORT = Number(arg("port", "3161"));
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "760"))];
const ONLY = arg("only").split(",").filter(Boolean);
const doing = (part) => !ONLY.length || ONLY.includes(part);
process.env.BASE = `http://127.0.0.1:${PORT}`;
// Nothing here may reach a paid key, our bot or a person.
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";
let bad = 0;
const say = (ok, what, saw = "") => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || saw === "" ? "" : `: ${JSON.stringify(saw)}`}`));

const DAY = 86_400_000;
const F = require("./fake-listings");
/** A season of `total`, `out` of them out, one every `every` days, the latest `ago` days back; pictures of its first episode where asked. */
function season(id, number, total, out, { every = 7, ago = 2, still = null, order = total, title = (n) => `Night ${n}` } = {}) {
  const at = (n) => Date.now() - ago * DAY + (n - out) * every * DAY - 60_000;
  const iso = (t) => new Date(t).toISOString();
  return {
    season: { id, number, name: "", episodeOrder: order, premiereDate: iso(at(1)).slice(0, 10), endDate: order ? iso(at(total)).slice(0, 10) : null },
    episodes: Array.from({ length: total }, (_, i) => ({ id: id * 1000 + i + 1, season: number, number: i + 1, type: "regular", name: title(i + 1), airdate: iso(at(i + 1)).slice(0, 10), airtime: "21:00", airstamp: iso(at(i + 1)), runtime: 60, image: still && i < out ? { medium: `${still}?small=${i + 1}`, original: `${still}?whole=${i + 1}` } : null })),
  };
}
const ART = (x) => `/mock/showcase/art/${x}.jpg`;
const us = { name: "ZT Network", country: { name: "United States", code: "US", timezone: "America/New_York" } };
const show = (id, name, seasons, o = {}) => ({ show: { id, name, type: o.type ?? "Scripted", genres: [], status: o.status ?? "Running", premiered: "2024-01-05", network: us, webChannel: null, image: o.poster ? { medium: o.poster, original: o.poster } : null, url: `https://www.tvmaze.com/shows/${id}`, schedule: { time: "21:00", days: [] } }, seasons, images: (o.wide ?? []).map((u) => ({ type: "background", resolutions: { original: { url: u } } })) });
function noHour(id, name, days) {
  const day = (n) => new Date(Date.now() + n * DAY - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const s = show(id, name, [{
    season: { id: id * 10 + 1, number: 1, name: "", episodeOrder: days.length, premiereDate: day(days[0]), endDate: day(days.at(-1)) },
    episodes: days.map((d, i) => ({ id: id * 1000 + i, season: 1, number: i + 1, type: "regular", name: `Secret ${i + 1}`, airdate: day(d), airtime: "", airstamp: `${day(d)}T12:00:00+00:00`, runtime: 60, image: null })),
  }], { poster: "/mock/showcase/art/harry-potter.jpg" });
  Object.assign(s.show, { network: null, webChannel: { name: "ZT Stream", country: null }, schedule: { time: "", days: [] } });
  return s;
}
const SHOWS = [
  show(990201, "ZT Wizard School", [season(9902011, 1, 8, 2, { ago: 0, still: ART("harry-potter") })], { poster: ART("severance") }),
  show(990202, "ZT Long Island", [season(9902021, 1, 13, 13, { ago: 700 }), season(9902022, 2, 13, 13, { ago: 350, still: ART("the-bear") }), season(9902023, 3, 30, 24, { ago: 2, still: ART("survivor") })], { poster: ART("survivor"), type: "Reality" }),
  show(990203, "ZT Big House", [season(9902031, 27, 38, 38, { ago: 400, every: 2 }), season(9902032, 28, 39, 39, { ago: 90, every: 2 })], { poster: ART("big-brother"), wide: [ART("big-brother")], type: "Reality" }),
  show(990204, "ZT Not Yet", [season(9902041, 1, 11, 0, { ago: -13 })], { poster: ART("traitors") }),
  show(990205, "ZT The Real People of Somewhere Hills", [season(9902051, 15, 20, 20, { ago: 300 }), season(9902052, 16, 1, 1, { ago: 3, order: null })]),
  show(990206, "ZT Every Night", [season(9902061, 1, 260, 260, { ago: 0, every: 1, order: null })], { type: "Talk Show", poster: ART("late-night") }),
  show(990207, "ZT Cup Final", [season(9902071, 2026, 7, 4, { ago: 1, every: 2, title: (n) => `Game ${n}: ZT Rays at ZT Brewers` })], { type: "Sports", poster: ART("f1") }),
  show(990208, "ZT One Night Only", [season(9902081, 1, 1, 1, { ago: 40 })], { status: "Ended", poster: ART("squid-game") }),
  // A streaming service's: days, and no hour, which TVmaze stamps noon UTC. Two out today; the next in two days.
  noHour(990210, "ZT No Hour", [0, 0, 2, 9, 16]),
  noHour(990211, "ZT No Hour Yet", [3, 10, 17]),
  show(990209, "ZT Tap Twice", [season(9902091, 1, 6, 3, { ago: 1 })], { poster: ART("the-wire") }),
];

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  fs.mkdirSync(SHOTS, { recursive: true });
  const down = async () => {
    await q("DELETE FROM shows WHERE tvmaze_id BETWEEN 990201 AND 990211");
    await q("DELETE FROM couches WHERE created_by LIKE 'zt_add_%'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt_add_%'`);
  };
  await down();
  const tv = await F.start({ shows: SHOWS });
  let app, b;
  try {
    const cookies = {};
    for (const [id, name] of [["zt_add_sam", "Sam"], ["zt_add_rose", "Rose"], ["zt_add_kim", "Kim"]]) {
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.invalid', true, true, now(), now())`, [id, name]);
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
      cookies[id] = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    }
    const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Add', 'zt_add_sam') RETURNING id");
    for (const id of Object.keys(cookies)) await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch.id, id, id === "zt_add_sam" ? "owner" : "member"]);
    // Something of his own, so Home has an Add a show.
    const [any] = await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'below-deck' ORDER BY ss.season_number LIMIT 1");
    await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ('zt_add_sam', $1, 3)", [any.id]);

    app = await require("./page-here").serve({ port: PORT, db: url.pathname.slice(1) });
    const as = async (id, method, at, body) => {
      const r = await fetch(process.env.BASE + at, { method, headers: { cookie: cookies[id], origin: process.env.BASE, "content-type": "application/json", "x-gys-listings": tv.url }, body: body && JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    };
    // Rose is on the long one, up to 9, for anybody to see; Kim's at 12, and hides it.
    const rose = await as("zt_add_rose", "POST", "/api/me/shows", { listing: 990202, seenThrough: 9 });
    const kim = await as("zt_add_kim", "POST", "/api/me/shows", { listing: 990202, seenThrough: 12, private: true });
    say(rose.status === 200 && kim.status === 200 && rose.body.seasonId === kim.body.seasonId, "two of the couch are on the long one", [rose, kim]);
    await as("zt_add_rose", "POST", "/api/me/shows", { listing: 990203, seenThrough: 39 });

    const { open } = require("./browser");
    b = await open({ width: W, height: H });
    const { page, quiet, errors } = b;
    await page.context().addCookies([{ name: "better-auth.session_token", value: cookies.zt_add_sam.split("=").slice(1).join("="), url: process.env.BASE }]);
    const sheet = page.locator("[role=dialog]:has([data-where-ask])");
    let n = 0;
    const shot = async (name) => {
      await quiet(400, 15000).catch(() => undefined);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOTS, `${W}-${String(++n).padStart(2, "0")}-${name}.png`) });
      const over = await page.evaluate(() => {
        const s = document.querySelector("[role=dialog]:has([data-where-ask])");
        const box = s?.getBoundingClientRect();
        const cut = s ? [...s.querySelectorAll("h2, h3, button, [data-go-line], [data-sheet-kicker]")].filter((e) => (e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1) && !e.closest("[data-numbers]")).map((e) => e.textContent.slice(0, 30)) : [];
        return { wide: document.documentElement.scrollWidth - innerWidth, top: box?.top, cut };
      });
      say(over.wide <= 0 && !over.cut.length && (over.top == null || over.top >= 0), `${name}: whole, and nothing wider than the phone`, over);
    };
    const line = () => sheet.locator("[data-go-line]").innerText();
    const kicker = async () => (await sheet.locator("[data-sheet-kicker]").innerText()).toLowerCase();
    const lit = () => sheet.locator('[data-far][aria-pressed="true"], [data-episode][aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.dataset.far ?? e.dataset.episode).join());
    const tap = (n) => sheet.locator(`[data-episode="${n}"]`).click();
    /** Add a show, searched to it, and its row tapped. */
    const find = async (name, { listings = true, wait = true, hit = name, kind = null } = {}) => {
      await page.context().setExtraHTTPHeaders(listings ? { "x-gys-listings": tv.url } : {});
      await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-add-show-poster]").first().click({ timeout: 60000 });
      await page.locator("[data-add-input]").fill(name);
      await page.locator(`[data-hit="${hit}"]${kind ? `[data-hit-kind="${kind}"]` : ""}`).first().click({ timeout: 30000 });
      await sheet.waitFor({ timeout: 20000 });
      if (wait) await sheet.locator("[data-where-save]:enabled, [data-where-go-to]").waitFor({ timeout: 30000 });
    };

    if (doing("real"))
      for (const [name, hit, file, then] of [
        ["Harry Potter", "Harry Potter", "real-harry-potter", null],
        ["Harry Potter", "Harry Potter", "real-harry-potter-one", async () => tap(1)],
        ["Severance", "Severance", "real-severance", null],
        ["Real Housewives of Beverly Hills", "The Real Housewives of Beverly Hills", "real-long-name", null],
        ["Big Brother", "Big Brother", "real-big-brother", async () => sheet.locator("[data-episode]").count().then((k) => k > 12 && tap(12))],
        ["Survivor", "Survivor", "real-survivor", async () => sheet.locator('[data-far="all"]').click()],
        ["Below Deck", "Below Deck", "real-below-deck", async () => tap(4)],
        ["The Traitors", "The Traitors", "real-traitors", null],
      ]) {
        await find(name, { listings: false, hit }).catch((e) => say(false, `${file}: ${e.message.split("\n")[0]}`));
        await then?.();
        await page.waitForFunction(() => [...document.querySelectorAll("[data-head-art] img")].every((i) => i.complete), null, { timeout: 20000 }).catch(() => undefined);
        console.log(`      ${file}: ${await kicker()} | ${(await sheet.locator("h2").innerText()).replace(/\s+/g, " ")} | ${await sheet.locator("[data-where-season]").getAttribute("data-where-season", { timeout: 300 }).catch(() => "one season")} | ${await line().catch(() => "")} | picture: ${await sheet.locator("[data-head-art]").getAttribute("data-head-art")}`);
        await shot(file);
      }

    if (doing("kinds")) {
      await find("ZT Wizard School");
      say((await kicker()) === "new today" && (await line()) === "Next: Episode 1" && (await lit()) === "none", "new today: not started till they say", [await kicker(), await line(), await lit()]);
      say((await sheet.locator("[data-episode]").count()) === 2 && (await sheet.locator("[data-to-come-episode]").count()) === 6 && !(await sheet.locator("[data-where-season]").count()), "two to tap, six to come, and no season to pick");
      say((await sheet.locator("[data-head-art] img").first().getAttribute("src")).endsWith("small=1") && (await sheet.locator("[data-head-art]").getAttribute("data-head-art")) === "still", "headed with its first episode, never a later one");
      await shot("new-today");
      await tap(1);
      say((await line()) === "Next: Episode 2" && (await lit()) === "1", "a tap on 1", [await line(), await lit()]);
      await shot("new-today-one");
      await tap(2);
      say((await lit()) === "all,2" && /^Next: [A-Z][a-z]/.test(await line()) && !/Episode/.test(await line()), "a tap on the last one out is all caught up, and says the day of the next", [await lit(), await line()]);

      await find("ZT Long Island");
      say((await kicker()) === "on now" && /6\s*to come/.test(await sheet.locator("[data-to-come]").innerText()) && (await sheet.locator("[data-episode]").count()) === 24, "24 of thirty: the six to come are said, not drawn");
      await sheet.locator('[data-far="all"]').click();
      await shot("thirty-caught-up");
      const faces = await sheet.locator("[data-standing]").evaluateAll((els) => els.map((e) => `${e.closest("[data-episode]").dataset.episode}:${e.dataset.standing}`));
      say(faces.join() === "9:1" && /Rose is there/.test(await sheet.locator('[data-episode="9"]').getAttribute("aria-label")), "Rose stands on 9; Kim, who hides it, on nothing", faces);
      const whole = await sheet.innerText();
      say(!/Kim/.test(whole + (await sheet.innerHTML())), "Kim isn't in it at all");
      const picker = sheet.locator("[data-where-season-pick]");
      const options = await picker.locator("option").allInnerTexts();
      say(options.length === 3 && /^Season 3 · On now/.test(options[0]), "three seasons to pick from, latest first", options);
      await sheet.locator('[role="switch"]').click();
      await picker.selectOption("2");
      await page.waitForFunction(() => document.querySelector("[data-numbers]")?.dataset.numbers === "13", null, { timeout: 15000 });
      say((await kicker()) === "finished" && (await lit()) === "none" && (await sheet.locator('[role="switch"]').getAttribute("aria-checked")) === "true", "another season: its own answer, and still hidden", [await kicker(), await lit()]);
      await sheet.locator('[data-far="all"]').click();
      say((await line()) === "Nothing left to watch" && /Seen it all/.test(await sheet.locator('[data-far="all"]').innerText()), "finished, and seen", await line());
      await shot("another-season");

      await find("ZT Big House");
      await tap(12);
      const box = await sheet.locator("[data-numbers]").evaluate((e) => ({ h: e.clientHeight, all: e.scrollHeight, y: e.scrollTop }));
      say(box.all > box.h + 40 && box.y === 0, "thirty-nine scroll in their own place, and a tap moves nothing", box);
      await shot("thirty-nine");
      await sheet.locator('[data-far="all"]').click();
      await page.waitForTimeout(200);
      say(await sheet.locator('[data-episode="39"]').evaluate((e) => { const [a, z] = [e.getBoundingClientRect(), e.closest("[data-numbers]").getBoundingClientRect()]; return a.top >= z.top && a.bottom <= z.bottom; }), "seen it all brings the last of them up");
      await shot("thirty-nine-all");

      await find("ZT Not Yet");
      say(/^starts /.test(await kicker()) && /^Starts /.test(await line()) && !(await sheet.locator("[data-far]").count()) && (await sheet.locator('[role="switch"]').count()) === 1, "not started: nothing to ask but whether to hide it", [await kicker(), await line()]);
      await shot("not-started");

      await find("ZT The Real People of Somewhere Hills");
      say(!(await sheet.locator("[data-numbers]").count()) && (await sheet.locator("[data-far]").count()) === 2 && (await sheet.locator("[data-head-art]").getAttribute("data-head-art")) === "none", "one out: the two answers; no picture: its colour");
      await shot("one-out-no-picture");
      await sheet.locator("[data-hide-why]").click();
      say(/Only you see/.test(await sheet.locator("[data-hide-line]").innerText()) && (await sheet.locator('[role="switch"]').getAttribute("aria-checked")) === "false", "its name says what hiding does, and hides nothing");
      await shot("what-hiding-does");

      await find("ZT Every Night");
      const drawn = await sheet.locator("[data-episode]").count();
      await sheet.locator("[data-numbers]").evaluate((e) => (e.scrollTop = e.scrollHeight));
      await sheet.locator('[data-episode="260"]').waitFor({ timeout: 5000 });
      say(drawn < 100 && (await sheet.locator("[data-episode]").count()) < 100, "a daily one: hundreds, and only the rows in sight are drawn", drawn);
      await shot("two-hundred-and-sixty");
      await tap(256);
      say((await line()) === "Next: Episode 257", "and any of them taps", await line());

      await find("ZT Cup Final");
      await tap(2);
      say((await sheet.locator('[data-episode="2"]').getAttribute("aria-label")) === "I’ve seen Game 2: ZT Rays at ZT Brewers" && (await line()) === "Next: Game 3", "a match is called what it is, aloud", [await sheet.locator('[data-episode="2"]').getAttribute("aria-label"), await line()]);
      await shot("a-match");

      await find("ZT One Night Only");
      say((await kicker()) === "finished" && !(await sheet.locator("[data-numbers]").count()) && /Seen it all/.test(await sheet.locator('[data-far="all"]').innerText()), "a special: started or seen");
      await shot("a-special");

      // The keyboard, and what's read aloud, in its order.
      await find("ZT Big House");
      await sheet.locator('[data-far="all"]').focus();
      await page.keyboard.press("Tab");
      const at = () => page.evaluate(() => document.activeElement?.dataset?.episode ?? document.activeElement?.getAttribute("role") ?? document.activeElement?.textContent);
      say((await at()) === "1", "Tab goes from the answers to the numbers, once", await at());
      for (const k of ["ArrowRight", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"]) await page.keyboard.press(k);
      const far = await at();
      const seen = await sheet.locator('[data-episode="30"]').evaluate((e) => { const [a, z] = [e.getBoundingClientRect(), e.closest("[data-numbers]").getBoundingClientRect()]; return a.top >= z.top && a.bottom <= z.bottom + 1; });
      await page.keyboard.press("Enter");
      say(far === "30" && seen && (await lit()) === "30", "the arrows go about them, in sight, and Enter answers", [far, seen, await lit()]);
      await page.keyboard.press("Tab");
      say(/Hide it/.test(await at()), "and Tab goes on, past the rest", await at());
      const aloud = await sheet.evaluate((s) => [...s.querySelectorAll("h2, h3, button, select, a, [role=group]")].filter((e) => !e.closest("[aria-hidden=true]") && (!e.dataset.episode || +e.dataset.episode < 3)).map((e) => e.getAttribute("aria-label") ?? e.textContent.trim().slice(0, 40)));
      console.log(`      read aloud: ${aloud.join(" / ")}`);
    }

    if (doing("saves")) {
      const posts = [];
      page.on("request", (r) => r.method() === "POST" && /\/api\/me\/shows$/.test(r.url()) && posts.push(r.postDataJSON()));
      await find("ZT Tap Twice");
      await sheet.locator('[role="switch"]').click();
      await tap(2);
      await sheet.locator("[data-where-save]").dblclick();
      await page.waitForFunction(() => !document.querySelector("[role=dialog] [data-where-save]"), null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const kept = await q("SELECT f.seen_through, f.private, f.following FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990209 AND f.user_id = 'zt_add_sam'");
      say(posts.length === 1 && kept.length === 1 && kept[0].seen_through === 2 && kept[0].private && kept[0].following, "a double tap adds it once: seen through 2, hidden", { posts, kept });
      const [fills] = await q("SELECT f.episodes FROM season_fills f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990209");
      say(fills?.episodes === true, "and what happened in the ones that are out is looked up, unasked", fills);
      const said = async () => ({ kicker: await kicker2(), name: await now.locator("h2").innerText(), go: await now.locator("[data-added-go]").innerText(), bars: await now.locator("[data-slate]").count() });
      const now = page.locator("[role=dialog]:has([data-added-ready])");
      const kicker2 = async () => (await now.locator("[data-sheet-kicker]").innerText()).toLowerCase();
      const a = await said();
      say(a.kicker === "on your list" && /tap twice/i.test(a.name) && /go to show/i.test(a.go) && a.bars >= 2 && (await now.locator("[data-head-art] img").count()) > 0, "added: the same picture and name, on your list, a bar a step, and Go to show", a);
      await shot("added");
      // Its answer needs somebody to look: whoever added it is given the way there.
      await q("UPDATE season_fills SET stuck_at = now(), message = 'ChatGPT''s answer needs a look before it''s a game.' WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990209)");
      await now.locator("[data-fill-make]").waitFor({ timeout: 20000 });
      say(!/ChatGPT.s answer/.test(await now.innerText()) && !(await now.locator(".text-live").count()), "needs a look: said plainly, never in red, with Make it a game to tap", await now.locator("[data-call-line]").innerText());
      await shot("needs-a-look");
      await now.locator("[data-fill-make]").click();
      await page.waitForURL(/page=make/, { timeout: 20000 });
      say((await page.locator("[role=dialog][data-open] [data-added-ready]").count()) === 0, "and it goes there, the sheet gone");
      await find("ZT Tap Twice");
      say((await kicker()) === "on your list" && !(await sheet.locator("[data-far], [role=switch], [data-where-save]").count()), "on your list: nothing to ask");
      await shot("on-your-list");
      await sheet.locator("[data-where-go-to]").click();
      await page.waitForURL(/\/show\//, { timeout: 20000 });
      say((await page.locator("[role=dialog][data-open]").count()) === 0, "Go to show goes, and the sheet's gone");
    }

    if (doing("slow")) {
      tv.slow = 1500;
      await find("ZT Wizard School", { wait: false });
      const early = await sheet.evaluate((s) => ({ name: s.querySelector("h2").textContent, head: s.querySelector("[data-sheet-hero]").offsetHeight, art: s.querySelector("[data-head-art]").dataset.headArt, off: s.querySelector("[data-where-save]").disabled }));
      await page.screenshot({ path: path.join(SHOTS, `${W}-${String(++n).padStart(2, "0")}-slow.png`) });
      // Its picture last of all.
      let let_go;
      const held = new Promise((r) => (let_go = r));
      await page.route(/harry-potter\.jpg/, async (r) => (await held, r.continue()));
      await sheet.locator("[data-where-save]:enabled").waitFor({ timeout: 20000 });
      const before = await sheet.evaluate((s) => ({ top: Math.round(s.getBoundingClientRect().top), head: s.querySelector("[data-sheet-hero]").offsetHeight }));
      await page.screenshot({ path: path.join(SHOTS, `${W}-${String(++n).padStart(2, "0")}-picture-to-come.png`) });
      let_go();
      await page.waitForFunction(() => [...document.querySelectorAll("[data-head-art] img")].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 });
      await page.waitForTimeout(500);
      const after = await sheet.evaluate((s) => ({ top: Math.round(s.getBoundingClientRect().top), head: s.querySelector("[data-sheet-hero]").offsetHeight }));
      say(early.name === "ZT Wizard School" && early.art === "none" && early.off && early.head === after.head && JSON.stringify(before) === JSON.stringify(after), "a slow phone: its name at once, its picture last, and nothing jumps for it", { early, before, after });
      await page.unroute(/harry-potter\.jpg/);
      tv.slow = 0;

      await page.context().setExtraHTTPHeaders({ "x-gys-listings": tv.url });
      await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-add-show-poster]").first().click({ timeout: 60000 });
      await page.locator("[data-add-input]").fill("ZT Cup Final");
      await page.locator('[data-hit="ZT Cup Final"]').first().waitFor({ timeout: 20000 });
      tv.down = true;
      await page.locator('[data-hit="ZT Cup Final"]').first().click();
      await sheet.locator("[data-where-again]").waitFor({ timeout: 60000 });
      say(/aren't answering/.test(await sheet.innerText()) && !(await sheet.locator("[data-where-save]").count()), "no answer: it says so, and offers to ask again");
      await shot("no-answer");
      tv.down = false;
      await sheet.locator("[data-where-again]").click();
      say(await sheet.locator('[data-episode="4"]').waitFor({ timeout: 30000 }).then(() => true, () => false), "asked again, it's there");
      await sheet.getByRole("button", { name: "Back to search" }).click();
      say((await page.locator("[data-add-input]").inputValue()) === "ZT Cup Final", "Back goes to the search, its words kept");
    }

    if (doing("nohour")) {
      // What the noon it's stamped with would be here: never on the page.
      const said = new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`).toLocaleTimeString("en-US", { hour: "numeric" }).replace(/\s/, "\\s?");
      const guess = new RegExp(`(?<!\\d|:)${said.replace("\\s?", "(?::00)?\\s?")}`);
      for (const [listing, seen, name] of [[990210, 2, "out"], [990211, 0, "coming"]]) {
        const { body } = await as("zt_add_sam", "POST", "/api/me/shows", { listing, seenThrough: seen });
        for (const at of [`/show/${body.seasonId}/tonight`, `/show/${body.seasonId}/episodes`, `/show/${body.seasonId}/games`, "/home"]) {
          await page.goto(process.env.BASE + at, { waitUntil: "domcontentloaded" });
          await quiet(1500, 25000).catch(() => undefined);
          if (at === "/home") await page.locator(`[data-tile="${body.seasonId}"]`).first().click({ timeout: 15000 }).catch(() => undefined);
          await page.waitForTimeout(1200);
          const text = await page.locator("body").innerText();
          say(!guess.test(text), `${name}, ${at.split("/").pop()}: no hour nobody gave`, (text.match(new RegExp(`.{0,40}${guess.source}.{0,20}`)) ?? [])[0]);
          await page.screenshot({ path: path.join(SHOTS, `${W}-nohour-${name}-${at.split("/").pop()}.png`) });
        }
      }
      await page.locator("[data-below-week]").first().scrollIntoViewIfNeeded().catch(() => undefined);
      await page.waitForTimeout(700);
      say(/any time/i.test(await page.locator('[data-below="week"]').innerText().catch(() => "")), "Home's week has it any time that day");
      await page.screenshot({ path: path.join(SHOTS, `${W}-nohour-week.png`) });
    }

    if (doing("places")) {
      await page.context().setExtraHTTPHeaders({ "x-gys-listings": tv.url });
      await page.goto(`${process.env.BASE}/show/${rose.body.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-follow-add]").click({ timeout: 60000 }).catch(async (e) => (await page.screenshot({ path: path.join(SHOTS, `${W}-its-own-page.png`) }), Promise.reject(e)));
      await sheet.locator("[data-where-save]:enabled").waitFor({ timeout: 20000 });
      say((await sheet.locator('[data-episode="9"] [data-standing]').count()) === 1 && (await sheet.locator("[data-episode]").count()) === 24 && !(await sheet.locator("[data-where-season]").count()) && /3$/.test((await sheet.locator("h2").innerText()).trim()), "a show's own Add: the same sheet, that season in its name, Rose on 9", await sheet.locator("h2").innerText());
      await shot("from-its-own-page");
      await tap(5);
      await sheet.locator("[data-where-save]").click();
      await page.waitForFunction(() => !document.querySelector("[role=dialog] [data-where-save]"), null, { timeout: 30000 });
      say((await q("SELECT seen_through, private FROM show_follows WHERE user_id = 'zt_add_sam' AND season_id = $1", [rose.body.seasonId]))[0]?.seen_through === 5, "and it's on their list, at 5");

      await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded" });
      const add = page.locator("[data-below-add]").first();
      const friend = page.locator("[data-below-person], [data-person-row]").filter({ hasText: "Rose" }).locator("[aria-expanded]").first();
      if (await friend.waitFor({ timeout: 15000 }).then(() => true, () => false)) await friend.click();
      if (await add.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
        await add.click();
        await sheet.locator("[data-where-save]:enabled").waitFor({ timeout: 20000 });
        say(/BIG HOUSE/i.test(await sheet.locator("h2").innerText()) && (await sheet.locator("[data-far]").count()) >= 2, "a friend's shelf: the same sheet", await sheet.locator("h2").innerText());
        await shot("from-a-friend");
      } else console.log("      (a friend's shelf wasn't reached here: check-hub-channels.js opens it)");
    }
    const real = errors.filter((e) => !/503|404|Failed to load|net::/.test(e));
    say(!real.length, "no errors on the page", real.slice(0, 3));
  } finally {
    await b?.close().catch(() => undefined);
    await app?.close?.();
    await tv.close();
    await down();
    await c.end();
  }
  console.log(bad ? `${bad} FAILED` : "All good");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
