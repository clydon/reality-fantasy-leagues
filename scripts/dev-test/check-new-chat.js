/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couch's one Chat in a browser (docs/PLAN-talk.md slice 4; src/new/show/one-chat.tsx), on chat-world.js's made-up couch: what stands
// where, the ways in and out, saying something and what it waits for, a line of yours changed and taken out, reading back, the dots, and what
// somebody behind is told. That no words get out is check-said-doors.js's; the order alone, tests/one-chat.test.js's.
//
//   BASE=http://localhost:3033 node scripts/dev-test/check-new-chat.js [outDir] [--keep]
//
// Needs what chat-world.js needs and a BASE (a dev server, or serve-routes.js with a package's pages). Brings its couch up and takes it down
// (`--keep` leaves it). `outDir`: a picture at each step. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const world = require("./chat-world");

const keep = process.argv.includes("--keep");
const OUT = process.argv.slice(2).find((a) => !a.startsWith("--")) || null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || "http://localhost:3000";
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 500)})`}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = (s, v) => pool.query(s, v).then((r) => r.rows);
  const w = await world.up(pool);
  const S = `/show/${w.seasonId}/chat`;
  const pic = async (p, name) => OUT && p.screenshot({ path: path.join(OUT, `${name}.png`) });
  const loaded = async (p) => {
    await p.locator("[data-one-chat] [data-chat-all]").waitFor({ timeout: 45_000 });
    await p.locator("[data-chat-loading]").waitFor({ state: "detached", timeout: 45_000 });
    await p.waitForTimeout(900);
  };
  const go = async (p, to) => (await p.goto(`${BASE}${to}`, { waitUntil: "load" }), loaded(p));
  /** What stands in the stream, in order: "night 11", "row 10", "held 11", "line <words>". */
  const stream = (p) =>
    p.locator("[data-one-chat]").evaluate((el) =>
      [...el.querySelectorAll("[data-night], [data-held], [data-msg]")].map((x) =>
        x.dataset.msg ? `line ${x.querySelector("button[aria-haspopup]").innerText.replace(/\s+/g, " ").trim()}` : x.dataset.held ? `held ${x.dataset.held.split(":").pop()}` : `${"nightRow" in x.dataset ? "row" : "night"} ${x.dataset.night.split(":").pop()}`
      )
    );
  const type = async (p, text) => {
    await p.locator("[data-composer] textarea").fill(text);
    await p.locator('[data-composer] button[aria-label="Send"]').click();
    await p.locator("[data-msg]", { hasText: text }).waitFor({ timeout: 15_000 }).catch(() => {});
    await p.waitForTimeout(500);
  };
  const kept = (text) => q("SELECT said_in, episode, season_id, couch_id, league_id FROM chat_messages WHERE text = $1", [text]);

  await world.say(pool, w, "few");
  const b = await world.browse("alex");
  const p = b.page;

  console.log("\n-- what stands where --");
  await p.goto(`${BASE}/home`, { waitUntil: "load" });
  await p.locator("[data-door-chat] [data-dot]").waitFor({ timeout: 45_000 }).catch(() => {});
  check((await p.locator("[data-door-chat] [data-dot]").count()) === 1, "Home's way in has a dot: something's been said");
  await p.waitForTimeout(1200);
  await p.locator("[data-door-chat]").click();
  await p.waitForURL(/\/chat/, { timeout: 15_000 });
  await loaded(p);
  await pic(p, "all");
  const all = await stream(p);
  check(all.map((x) => (x.startsWith("line") ? "line" : x)).join() === "row 3,row 10,line,line,line,night 4,line,night 11", "each night once, where the last of it was said; the last two open, the ones before a row each", all);
  check(all.filter((x) => x.startsWith("line")).length === 4 && /^line Riley on Survivor · /.test(all[2]) && ![all[3], all[4], all[6]].some((x) => / on /.test(x.split("·")[0].slice(0, 20))), "the rest as lines: on Survivor where it was said there, and nothing where it was said to everybody", all.slice(3));
  check(!/revealed|Show it anyway|Show them/.test(await p.locator("[data-one-chat]").innerText()), "no line of who revealed what, and no Show it anyway");
  const place = await p.evaluate(() => ({ left: document.documentElement.scrollHeight - scrollY - innerHeight, wide: document.documentElement.scrollWidth }));
  check(place.left < 4 && place.wide === 390, "it opens at the newest, and nothing's wider than the phone", place);
  check((await p.locator("[data-chat-show] [data-dot]").count()) === 2 && (await p.locator(`[data-chat-show="${w.quietSeasonId}"] [data-dot]`).count()) === 0, "a dot on the two shows somebody's talked about, none on the one nobody has");
  const reads = await q("SELECT count(*)::int AS n FROM couch_chat_reads WHERE couch_id = $1 AND user_id = $2", [w.couchId, w.users.alex]);
  check(reads[0].n >= 3, "looked at: every show on it is marked", reads);

  console.log("\n-- saying something, and what it waits for --");
  const wait = () => p.locator("[data-wait]").innerText().then((x) => x.replace(/\s+/g, " ").trim(), () => null);
  const letters = (text) => p.locator("[data-composer] textarea").fill(text).then(() => p.waitForTimeout(300));
  check((await wait()) === null, "nothing typed, nothing asked");
  await letters("W");
  check(/^Could it spoil Survivor, Episode 11\? Sam hasn.t seen it Yes, Sam waits No, everybody now$/.test((await wait()) ?? ""), "a letter in it, the box asks about the last to air where somebody's behind", await wait());
  await pic(p, "typing");
  check((await p.locator('[data-wait-pick="wait"]').getAttribute("aria-checked")) === "true", "and it waits unless you say not");
  await type(p, "Who's bringing the sofa");
  const [held] = await kept("Who's bringing the sofa");
  check(held?.said_in === "couch" && held.episode === world.EP && held.season_id === w.seasonId && !held.league_id, "left on Wait: to the couch, held to that episode", held);
  check((await wait()) === null, "sent, and it asks nothing again");
  const says = p.locator("[data-msg]", { hasText: "Who's bringing the sofa" }).locator("[data-waits]");
  await says.waitFor({ timeout: 15_000 }).catch(() => {});
  check(/^Sam sees this after Survivor, Episode 11 Show it now$/.test((await says.innerText().catch(() => "")).replace(/\s+/g, " ").trim()), "the line says who's still to read it", await says.innerText().catch(() => null));
  await pic(p, "waits");
  await says.locator("[data-waits-now]").click();
  await says.waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  const [opened] = await kept("Who's bringing the sofa");
  check((await says.count()) === 0 && opened.episode === 0 && opened.season_id === null, "Show it now, on the line: it waits for nobody", opened);
  await letters("Is");
  await p.locator('[data-wait-pick="now"]').click();
  await pic(p, "show-now");
  await type(p, "Is anybody there on Sunday");
  const [now] = await kept("Is anybody there on Sunday");
  check(now?.said_in === "couch" && now.episode === 0 && now.season_id === null, "Show it now: held to nothing", now);
  await letters("x");
  check((await p.locator('[data-wait-pick="wait"]').getAttribute("aria-checked")) === "true", "and it asks afresh for the next");
  await letters("");
  check((await stream(p)).at(-1).endsWith("Is anybody there on Sunday"), "it's there, at the foot", (await stream(p)).at(-1));

  console.log("\n-- a line of yours --");
  const mine = p.locator("[data-msg]", { hasText: "Is anybody there on Sunday" });
  await mine.locator("button[aria-haspopup]").click();
  await p.locator("[data-message-sheet]").getByRole("button", { name: "Edit", exact: true }).click();
  await p.locator('textarea[aria-label="Message"]').last().fill("Is anybody there on Saturday");
  await p.getByRole("button", { name: "Save", exact: true }).click();
  const changed = p.locator("[data-msg]", { hasText: "Is anybody there on Saturday" });
  await changed.waitFor({ timeout: 15_000 }).catch(() => {});
  check((await changed.count()) === 1 && (await kept("Is anybody there on Saturday")).length === 1, "changed, and it says so", await changed.innerText().catch(() => null));
  await p.waitForTimeout(700);
  await changed.locator("button[aria-haspopup]").click();
  await p.locator("[data-message-sheet]").getByRole("button", { name: "Delete", exact: true }).click();
  await changed.waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  check((await changed.count()) === 0 && !(await kept("Is anybody there on Saturday")).length, "and taken out");
  await p.waitForTimeout(700);
  const theirs = p.locator("[data-msg]", { hasText: "Still thinking about that vote" });
  await theirs.locator("button[aria-haspopup]").click();
  await p.locator('[data-message-sheet] [aria-label="React 🔥"]').click();
  await theirs.locator('[aria-label^="🔥 1"]').waitFor({ timeout: 15_000 }).catch(() => {});
  check((await theirs.locator('[aria-label^="🔥 1, including you"]').count()) === 1, "an emoji on somebody else's");

  console.log("\n-- one show, and back --");
  await p.locator(`[data-chat-show="${w.seasonId}"]`).click();
  await p.waitForURL(new RegExp(S), { timeout: 15_000 });
  await p.locator(`[data-one-chat="${w.seasonId}"] [data-night]`).first().waitFor({ timeout: 30_000 });
  await p.waitForTimeout(900);
  await pic(p, "show");
  const one = await stream(p);
  check(one[0] === "night 10" && one[2] === "night 11" && one.length === 3 && /Riley/.test(one[1]) && !/on Survivor/.test(one[1]), "its poster picked: its nights and its lines alone, none saying which show", one);
  check((await p.locator("nav[aria-label=Show]").count()) === 1 && (await p.locator("[data-one-chat] h1").innerText()).toLowerCase() === "chat" && (await p.locator("[data-progress-control]").count()) === 0, "the show's tabs under it, and the couch's top over it");
  await letters("S");
  check((await wait()) === null, "and no question: what's said here is on the show");
  await letters("");
  await type(p, "Said on the show's own");
  const [on] = await kept("Said on the show's own");
  check(on?.said_in === "show" && on.season_id === w.seasonId && on.episode === world.EP, "said there, it's the show's", on);
  await p.locator("[data-chat-all]").click();
  await p.waitForURL(/\/chat(\?|$)/, { timeout: 15_000 });
  await loaded(p);
  check((await stream(p)).at(-1).includes("on Survivor"), "All again: the same line, saying which show", (await stream(p)).at(-1));
  await p.locator('[data-one-chat] button[aria-label="Back"]').click();
  await p.waitForURL(/\/home/, { timeout: 15_000 });
  await p.waitForTimeout(1500);
  check(true, "Back is Home, whichever posters were tapped");
  check((await p.locator("[data-door-chat]").count()) === 1 && (await p.locator("[data-door-chat] [data-dot]").count()) === 0, "with no dot now");

  console.log("\n-- a night opens its episode --");
  await go(p, "/chat");
  await p.waitForTimeout(800);
  await p.locator(`[data-night="night:${w.seasonId}:${world.EP}"]`).click();
  await p.waitForURL(/\/episodes\?page=ep11/, { timeout: 15_000 });
  await p.locator(`[data-record="${world.EP}"] [data-how-was-it]`).waitFor({ timeout: 30_000 });
  check(true, "Episode 11's page, told with what was said");
  await p.locator(".nd-showbar").getByRole("button", { name: "Chat", exact: true }).click({ timeout: 10_000 }).catch((e) => check(false, "its Back says Chat", e.message.split("\n")[0]));
  await p.waitForURL(/\/chat$/, { timeout: 10_000 }).catch(() => p.goBack());
  await loaded(p);
  check((await stream(p)).length > 5, "and back is Chat");

  console.log("\n-- as somebody else speaks --");
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await q("INSERT INTO chat_messages (couch_id, user_id, author_name, type, text, episode, said_in) VALUES ($1, $2, 'Riley', 'message', 'Just now, to everybody', 0, 'couch')", [w.couchId, w.users.riley]);
  const fresh = p.locator("[data-msg]", { hasText: "Just now, to everybody" });
  await fresh.waitFor({ timeout: 12_000 }).catch(() => {});
  await p.waitForTimeout(900);
  check((await fresh.count()) === 1 && (await p.evaluate(() => document.documentElement.scrollHeight - scrollY - innerHeight)) < 6, "it's there within a poll, and the page is still at the foot");

  console.log("\n-- a show nobody's said a word about --");
  await go(p, `/show/${w.quietSeasonId}/chat`);
  await pic(p, "empty");
  const empty = (await p.locator("[data-chat-empty]").innerText()).replace(/\s+/g, " ").trim();
  check(empty === "Episode 3 Riley and you have seen it. Nobody’s said a word yet", "the last you've seen, who else has, and the way to it", empty);
  check(/\/episodes\?page=ep3/.test(await p.locator("[data-chat-empty]").getAttribute("href")), "which is its page");

  console.log("\n-- an old address --");
  const [game] = await q("SELECT id FROM leagues WHERE slug = 'zt-nd-lineup'");
  await p.goto(`${BASE}/chat?league=${game.id}`, { waitUntil: "load" });
  check(new URL(p.url()).pathname === S, "the older design's /chat?league= still goes to that game's show", p.url());
  check(!b.errors.length, "no page errors (alex)", b.errors.slice(0, 4));

  console.log("\n-- reading back --");
  await world.say(pool, w, "long");
  await go(p, "/chat");
  await pic(p, "long");
  const had = await stream(p);
  check(had.length === 60 && (await p.locator("[data-earlier]").count()) === 1, "sixty of them, and Earlier over them", had.length);
  await p.locator("[data-earlier]").scrollIntoViewIfNeeded();
  const spot = () => p.locator("[data-msg]", { hasText: had[2].replace(/^line .*(?:AM|PM|\d) /, "").slice(0, 60) }).first().evaluate((e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
  const top = await spot();
  await p.locator("[data-earlier]").click();
  await p.waitForFunction(() => document.querySelectorAll("[data-msg], [data-night], [data-held]").length > 60, null, { timeout: 20_000 }).catch(() => {});
  await p.waitForTimeout(600);
  const more = await stream(p);
  check(more.length === 120 && more.slice(-60).join() === had.join(), "sixty more, over the ones that were there", more.length);
  const after = await spot();
  check(top !== null && after !== null && Math.abs(after - top) < 80, "and the page hasn't moved from what was being read", [top, after]);
  await p.locator("[data-earlier]").click();
  await p.waitForFunction(() => !document.querySelector("[data-earlier]"), null, { timeout: 20_000 }).catch(() => {});
  check((await p.locator("[data-earlier]").count()) === 0, "back to the first of it, there's no more to ask for", (await stream(p)).length);
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 700 });
    await p.waitForTimeout(500);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(wide <= 0, `long names and long lines, at ${width}: nothing wider than the phone`, wide);
  }
  await go(p, S);
  const asks = await p.locator("[data-composer] textarea").evaluate((el) => {
    const c = document.createElement("canvas").getContext("2d");
    const s = getComputedStyle(el);
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return { says: el.placeholder, wide: Math.ceil(c.measureText(el.placeholder).width), room: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) };
  });
  check(asks.wide <= asks.room && /Survivor/.test(asks.says), "what the box says fits on one line at 320, and still says the show", asks);
  await p.setViewportSize({ width: 390, height: 844 });

  console.log("\n-- nobody's said anything --");
  await world.say(pool, w, "quiet");
  await go(p, "/chat");
  await pic(p, "quiet");
  check(/Nobody.s said a word yet/i.test(await p.locator("[data-chat-empty]").innerText()) && (await p.locator("[data-composer]").count()) === 1, "it says so, and there's the box");
  check(!b.errors.length, "no page errors (alex, long and quiet)", b.errors.slice(0, 4));
  await b.close();

  console.log("\n-- a night behind --");
  await world.say(pool, w, "few");
  const s = await world.browse("sam");
  await go(s.page, "/chat");
  await pic(s.page, "behind");
  const behind = await stream(s.page);
  check(behind.includes("held 11") && !behind.includes("night 11") && behind.includes("night 10"), "Sam: Episode 10's card, and a row for 11 where it aired", behind);
  const row = (await s.page.locator("[data-held]").innerText()).replace(/\s+/g, " ").trim();
  check(row === "Alex, Riley and others talked about Survivor, Episode 11 To read it, watch it or say you’ve seen it", "whose, and where it opens", row);
  check(!/POCKET|rice in|Sharonda|thinking about that vote/.test(await s.page.locator("body").innerText()), "none of the words");
  check(behind.filter((x) => x.startsWith("line")).length === 3, "what was said to the couch is Sam's, though it waits for a show Sam doesn't watch", behind);
  await s.page.locator("[data-composer] textarea").fill("x");
  check((await s.page.locator("[data-wait]").count()) === 0, "and nobody's behind Sam to ask about");
  await s.page.locator("[data-composer] textarea").fill("");
  const was = await s.page.locator("[data-one-chat]").innerHTML();
  for (let i = 0; i < 5; i++) await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, episode, said_in) VALUES ($1, $2, $3, 'Riley', 'message', 'zt held', 11, 'show')", [w.couchId, w.seasonId, w.users.riley]);
  await s.page.waitForTimeout(7000);
  check((await s.page.locator("[data-one-chat]").innerHTML()) === was, "five more on 11, and nothing on the page has changed");
  await s.page.locator("[data-held]").click();
  await s.page.waitForURL(/page=ep11/, { timeout: 15_000 });
  await s.page.locator("[data-not-seen]").waitFor({ timeout: 30_000 });
  check((await s.page.locator("[data-not-seen-act]").count()) > 0 && (await s.page.locator("[data-held-talk]").count()) === 1, "it opens the episode, where Watch and I've seen it are");
  check(!s.errors.length, "no page errors (sam)", s.errors.slice(0, 4));
  await s.close();

  console.log("\n-- on no couch --");
  // Casey, left with the show alone: its Chat tab isn't there, and an old link to it still opens.
  await q("DELETE FROM couch_members WHERE user_id = $1", [w.users.casey]);
  const c = await world.browse("casey");
  await c.page.goto(`${BASE}/show/${w.seasonId}/chat`, { waitUntil: "load" });
  await c.page.locator("[data-chat-alone]").waitFor({ timeout: 45_000 }).catch(() => {});
  await c.page.waitForTimeout(1200);
  await pic(c.page, "no-couch-show");
  const said = (await c.page.locator("[data-chat-alone]").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  check(/^Chat is for a couch: your friends talking about Survivor.*Start a couch Join one$/.test(said), "a show's Chat says what it's for, and how to have one", said);
  const over = await c.page.evaluate(() => {
    const [bar, words] = [document.querySelector(".nd-showbar, header"), document.querySelector("[data-chat-alone]")].map((e) => e?.getBoundingClientRect());
    return bar && words && { bar: [bar.top, bar.bottom], words: words.top, tabs: document.querySelectorAll("nav[aria-label=Show]").length };
  });
  check(over && over.bar[0] >= -1 && over.words >= over.bar[1] - 1 && over.tabs === 1 && (await c.page.locator("[data-one-chat]").count()) === 0, "under the show's own bar, none of it covered, and its tabs", over);
  await c.page.locator("header").getByRole("button", { name: /Home/ }).first().click({ timeout: 10_000 }).catch((e) => check(false, "a way back", e.message.split("\n")[0]));
  await c.page.waitForURL(/\/home/, { timeout: 15_000 }).catch(() => {});
  check(/\/home/.test(c.page.url()), "and Back is Home", c.page.url());
  check((await c.page.locator("[data-door-chat]").count()) === 0, "which has no way in to a Chat");
  await c.page.goto(`${BASE}/chat`, { waitUntil: "load" });
  await c.page.locator("[data-chat-alone]").waitFor({ timeout: 45_000 }).catch(() => {});
  await c.page.waitForTimeout(700);
  await pic(c.page, "no-couch");
  check(/It.s only you here/i.test(await c.page.locator("[data-chat-alone]").innerText().catch(() => "")), "the couch's own says it's only you, and how to start one");
  check(!c.errors.length, "no page errors (casey)", c.errors.slice(0, 4));
  await c.close();

  if (!keep) await world.down(pool);
  await pool.end();
  console.log(failed ? `\n${failed} failed` : "\nChat holds.");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
