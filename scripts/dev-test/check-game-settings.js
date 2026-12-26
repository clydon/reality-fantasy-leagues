// Dev-only browser check of a game's settings page (src/new/manage/settings-page.tsx; docs/design-round/game-board-shape.md), at a phone's width. What a save does to the stored game is
// check-board-saves.js's, over HTTP; this is the page: what's on it for whom, and that a tap on it does what it says.
//   new-fixture.js's couch, alex running all three games:
//     Games you run lists them, one opening its settings; the game's own ⋯ does too, for anybody in it. An arrow on what can change and nothing else. How many play: drawn as it's tapped,
//     one "Saved" once the sheet's shut, its Undo; put back where it was, no "Saved". A tap twice is one save. Didn't save: the number goes back and the sheet says so, and it's kept once
//     it can be. When it's due, how long, who's out, who can come in: each opened, set and undone. Fewer play and back: nobody's lineup has moved. A named scoring tried, saved at Done and
//     undone. The question mark: what the choice it's on does, and it changes with it. Advanced: shut, opened, a switch that saves by itself. The links that used to open one of the old
//     page's lines open its part. The name, by the pencil beside it; frozen and not, from This season's rules; somebody's role, and the ways out; who's replaced, its swaps, and somebody new picked for a friend. riley, who helps: the lock and nothing else. jordan, who plays: no arrows, no jobs, her way out. (Somebody
//     who only watches is game-board-shots.js's, on a couch with one: --who=casey.)
//   replace-fixture.js's Couch Cup: somebody new picked for a friend who hasn't, from her face; nothing of it on the sheet of somebody who's an episode behind.
//   short-games-fixture.js's busy season: the finished games folded on the list, put away in one tap, and the toast's Undo bringing them all back.
//   Nothing wider than the screen; no page errors.
//
//   BASE=http://localhost:3045 node scripts/dev-test/check-game-settings.js [--width=412] [--height=844] [--keep] [--only=page|busy|friend] [--shots=<folder>]
//
// Brings the fixtures up and takes them down; zt-nd rows only; refuses a non-local database. Shares new-fixture's zt_nd_ couch: never run beside another check on it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const shortGames = require("./short-games-fixture");
const replaced = require("./replace-fixture");
const S = require("./board-page");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-game-settings runs against a local database only");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "844"))];
const KEEP = args.includes("--keep");
const ONLY = arg("only", "");
const SHOTS = arg("shots", "");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) {
    failed++;
    if (more !== undefined && more !== "") console.log(`      ${String(more).slice(0, 400)}`);
  }
};
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

async function as(who, what, fn) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, motion: "reduce" });
  try {
    await fn(b.page, b.BASE);
    // (The one it makes itself, to see what a save that fails says.)
    const errors = b.errors.filter((e) => !/status of 500.*backstage\/game\?/.test(e));
    if (errors.length) check(false, `${who} · ${what}: no page errors`, errors.slice(0, 3).join(" | "));
  } catch (e) {
    check(false, `${who} · ${what}`, e.message.split("\n").slice(0, 3).join(" "));
  } finally {
    await b.close();
  }
}
/** The parts of the block with an arrow, and who's in's. */
const arrows = (p) => p.locator("[data-game-settings] [data-cell]:not([data-fixed])").evaluateAll((xs) => xs.map((x) => x.dataset.cell).filter((c) => c !== "points"));
const words = async (loc) => (await loc.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
/** Till it's so, or ten seconds. */
async function until(fn, ms = 10000) {
  for (const t = Date.now(); Date.now() - t < ms; ) {
    if (await fn()) return true;
    await new Promise((ok) => setTimeout(ok, 120));
  }
  return false;
}

async function page(pool) {
  const fx = await fixture.up(pool);
  const seasonId = fx.seasonId;
  const L = fx.leagues;
  const state = async (id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
  const setting = async (id, k) => (await state(id)).settings[k];

  await as("alex", "his games, and one of them", async (p, BASE) => {
    await p.goto(`${BASE}/show/${seasonId}/backstage/settings`, { waitUntil: "load", timeout: 90000 });
    await p.locator("[data-settings-list]").waitFor({ timeout: 45000 });
    check((await p.locator("[data-games-you-run] [data-settings-list] [data-settings-row]").count()) === 3, "Games you run: a row for each of the three");
    check(!(await wide(p)), "the list fits the screen");
    await p.locator(`[data-settings-row="${L.lineup}"]`).click();
    await S.settled(p);
    const g = p.locator(`[data-game-settings="${L.lineup}"]`);
    check(/settings/i.test(await words(p.locator("h1").last())) && (await words(p.locator("[data-board-name]").last())) === "Lineup League", "one opens its settings, by its name", await words(p.locator("[data-board-name]").last()));
    check((await g.getAttribute("data-game-is")) === "on", "it's on");
    check(JSON.stringify(await arrows(p)) === JSON.stringify(["team", "due", "season", "out", "people"]), "an arrow on what can change, and nothing else", (await arrows(p)).join());
    check((await p.locator("[data-game-settings] [data-person]").count()) === 4 && (await p.locator("[data-game-settings] [data-person]").first().getAttribute("data-person")) === "alex", "everybody in it, you first");
    check(!(await wide(p)), "the page fits the screen");

    // How many play: drawn as it's tapped, saved once, and undone. (Somebody's set theirs for the next one.)
    const lineups = async () => JSON.stringify((await state(L.lineup)).episodes.map((e) => e.lineups ?? {}));
    const set = await lineups();
    const lead = () => words(S.cell(p, "team"));
    const three = await lead();
    await S.part(p, "team");
    await S.step(p, "size.n", -1);
    check(await until(async () => /^2\b/.test((await lead()).replace(/^\D*/, "")), 1000), "the block says it as it's tapped", await lead());
    check((await S.done(p)) === "Saved", "one Saved, once the sheet's shut");
    check((await setting(L.lineup, "activeSlots")) === 2, "and it's kept");
    await S.undo(p);
    check((await setting(L.lineup, "activeSlots")) === 3 && (await until(async () => (await lead()) === three)), "its Undo puts it back, on the page too", await lead());
    check((await lineups()) === set, "and everybody's lineup is as they set it", `${await lineups()}\n      ${set}`);
    await S.part(p, "team");
    await S.step(p, "size.n", -1);
    await S.step(p, "size.n", 1);
    await S.done(p, { saves: false });
    await p.waitForTimeout(1500);
    check(!(await S.saysSaved(p).isVisible()) && (await setting(L.lineup, "activeSlots")) === 3 && (await lineups()) === set, "put back where it was: nothing to say, and nobody's lineup has moved");

    // The question mark: what the choice it's on does, and it changes as another's tapped.
    await S.part(p, "out");
    const mark = p.locator("[role=dialog] [data-why]").last();
    check((await p.locator("[data-board-sheet] [data-said]").count()) === 0, "nothing's explained till it's asked");
    await mark.click();
    const said = () => words(p.locator("[data-board-sheet] [data-said]").first());
    const first = await said();
    check(first.length > 20, "the question mark says what the choice it's on does", first);
    await S.pick(p, "out", "none");
    check(await until(async () => (await said()) !== first && /isn.t replaced/.test(await said()), 3000), "and what another does, once that's tapped", await said());
    await mark.click();
    check((await p.locator("[data-board-sheet] [data-said]").count()) === 0, "tapped again, it's gone");
    check((await S.done(p)) === "Saved" && /Out is out/.test(await words(S.cell(p, "out"))), "somebody's out: out is out", await words(S.cell(p, "out")));
    await S.undo(p);

    // A named scoring: tried in the sheet, saved at Done by the Scoring page's own save. It counts every episode again, and says so where the others say from when, and with its Undo.
    const points = () => words(S.cell(p, "points"));
    const was = await points();
    await S.part(p, "points");
    check(/Counts every episode again/.test(await words(p.locator("[role=dialog]").last())), "the points' sheet says it counts every episode again", (await words(p.locator("[role=dialog]").last())).slice(0, 80));
    await p.locator('[data-point-sets] [data-set="nominus"]').click();
    check(await until(async () => /No negatives/.test(await points()), 2000) && (await setting(L.lineup, "pointsSet"))?.key !== "nominus", "no negatives, tried: the block says it, and nothing's saved yet", await points());
    await p.locator("[data-sheet-done]").last().click();
    check(await until(async () => (await setting(L.lineup, "pointsSet")) != null, 15000), "saved at Done", JSON.stringify(await setting(L.lineup, "pointsSet")));
    await S.saved(p);
    check(/Saved\. Counts every episode again/.test(await words(S.saysSaved(p).last())), "and says it again with its Undo", await words(S.saysSaved(p).last()));
    await S.undo(p, /back|Undone/i);
    check(await until(async () => (await points()) === was, 10000), "and its Undo", await points());

    // Advanced: one line, shut; a switch in it saves by itself.
    const line = p.locator("[data-game-settings] [data-advanced-line]");
    check((await line.getAttribute("aria-expanded")) === "false" && (await p.locator("[data-advanced-row]").count()) === 0, "Advanced is one line, shut", await words(line));
    const hidden = await S.row(p, "hidden", { open: false });
    const on = (await hidden.getByRole("switch").getAttribute("aria-checked")) === "true";
    const box = await hidden.getByRole("switch").boundingBox();
    check(box.x + box.width <= W, "its switch is whole, on the screen", JSON.stringify(box));
    await hidden.getByRole("switch").click();
    await S.saved(p);
    check(!!(await setting(L.lineup, "hideStartersUntilLock")) === !on, "lineups stay hidden: a tap, and it's saved");
    await S.undo(p);
    check(!!(await setting(L.lineup, "hideStartersUntilLock")) === on, "and undone");
    check((await p.locator("[data-advanced-row][data-settled] button").count()) === 0, "what's settled there has nothing to tap");

    // Twice is once.
    let sent = 0;
    p.on("request", (r) => r.method() === "PATCH" && /backstage\/game\?/.test(r.url()) && sent++);
    await S.part(p, "due");
    const strict = S.lever(p, "pace").locator('[data-pick="strict"]');
    await strict.dblclick();
    await S.done(p);
    check(sent === 1 && (await setting(L.lineup, "lockAtAir")) === true, "a tap twice is one save", `${sent} sent`);
    await S.undo(p);
    check(!(await setting(L.lineup, "lockAtAir")), "when it's due, and back");

    // It can't be saved: it goes back, and says so; then it can.
    await p.route("**/backstage/game?**", (r) => (r.request().method() === "PATCH" ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.fallback()));
    await S.part(p, "team");
    await S.step(p, "size.n", -1);
    await p.locator("[role=dialog] [role=alert]").waitFor({ timeout: 10000 });
    check(/didn.t save/i.test(await words(p.locator("[role=dialog] [role=alert]").last())) && (await words(S.lever(p, "size.n").locator("output"))) === "3", "it can't be saved: the number goes back, and the sheet says so", `${await words(p.locator("[role=dialog] [role=alert]").last())} · ${await words(S.lever(p, "size.n").locator("output"))}`);
    await p.unroute("**/backstage/game?**");
    await S.step(p, "size.n", -1);
    check((await p.locator("[role=dialog] [role=alert]").count()) === 0, "tapped again, it's not said any more");
    check((await S.done(p)) === "Saved" && (await setting(L.lineup, "activeSlots")) === 2, "and it's saved once it can be");
    await S.undo(p);

    // How long, and who can come in.
    await S.part(p, "season");
    await p.locator('[data-board-sheet="season"] [data-pick="merged"]').click();
    check((await S.done(p)) === "Saved" && /To the merge/.test(await words(S.cell(p, "season"))), "how long: to the merge", await words(S.cell(p, "season")));
    await S.undo(p);
    check(await until(async () => /To the finale/.test(await words(S.cell(p, "season")))), "and to the finale again");
    await S.part(p, "people");
    await S.pick(p, "join.join", "locked");
    check((await S.done(p)) === "Saved" && /Nobody new/.test(await words(S.cell(p, "people"))) && (await p.locator("[data-head-invite], [data-invite]").count()) === 0, "nobody new: said beside everybody, and no way to invite one");
    await S.undo(p);

    // What it's called.
    await p.locator("[data-rename-open]").click();
    await p.locator("[data-rename] input").fill("ZT Tuesday League");
    await p.locator("[data-rename] button[type=submit]").click();
    await p.getByText("It’s ZT Tuesday League now").waitFor({ timeout: 15000 });
    check((await words(p.locator("[data-board-name]").last())) === "ZT Tuesday League", "its name, over the page as well");
    await S.undo(p, "Back to Lineup League");
    check((await pool.query("SELECT name FROM leagues WHERE id = $1", [L.lineup])).rows[0].name === "Lineup League", "and back");

    // Frozen: every game at once, from This season's rules and never from one game's page, which says that it is and goes there. Nothing changes till it's not.
    const freeze = p.locator('[data-rows="freeze"] [data-row="freeze"]');
    const all = async () => (await Promise.all([L.lineup, L.outlast, L.pool].map((id) => setting(id, "lockedDown")))).map(Boolean).join();
    check((await p.locator('[data-game-settings] [data-row="freeze"]').count()) === 0, "freezing the season isn't on one game's page");
    await p.locator('[data-quiet] [data-row="rulebook"]').click();
    await freeze.waitFor({ timeout: 45000 });
    check((await freeze.getAttribute("aria-checked")) === "false" && /Freeze for the season All 3 of your games here/.test(await words(freeze)), "it's with the season's rules, and says how many games", await words(freeze));
    await freeze.click();
    check((await until(async () => (await freeze.getAttribute("aria-checked")) === "true", 20000)) && (await all()) === "true,true,true", "frozen: all three", await all());
    check(!(await wide(p)), "the rules page fits the screen");
    await S.open(p, { BASE, seasonId, leagueId: L.lineup });
    check((await arrows(p)).length === 0 && (await p.locator("[data-frozen]").count()) === 1, "its page says so over the block, and has no arrows");
    await S.part(p, "team");
    check((await p.locator("[data-board-sheet] [data-step], [data-board-sheet] [data-pick]").count()) === 0 && (await p.locator("[data-board-sheet] [data-already]").count()) === 1, "and nothing in a sheet to tap, only how it's set");
    await S.done(p, { saves: false });
    await p.locator("button[data-frozen]").click();
    await freeze.waitFor({ timeout: 45000 });
    check((await freeze.getAttribute("aria-checked")) === "true", "tapped, it goes to the switch");
    await freeze.click();
    check((await until(async () => (await freeze.getAttribute("aria-checked")) === "false", 20000)) && (await all()) === "false,false,false", "and off again, all three", await all());
    await S.open(p, { BASE, seasonId, leagueId: L.lineup });
    check((await p.locator("[data-frozen]").count()) === 0 && (await arrows(p)).length === 5, "open again");

    // What somebody does in it, and out.
    const riley = await S.person(p, "riley");
    check((await riley.locator("[data-pick]").count()) === 3 && (await riley.locator('[data-pick="role-admin"]').getAttribute("aria-pressed")) === "true", "riley helps");
    await riley.locator('[data-pick="role-member"]').click();
    await p.getByText("riley: plays").waitFor({ timeout: 15000 });
    check((await S.face(p, "riley").getAttribute("data-person-role")) === "plays", "she plays, and nothing more");
    await S.undo(p);
    check(await until(async () => (await S.face(p, "riley").getAttribute("data-person-role")) === "helps"), "and she helps again");
    const sam = await S.person(p, "sam");
    await sam.locator('[data-row="take-out"]').click();
    const hold = p.locator("[role=dialog]").last();
    check(await until(async () => /Take sam out of Lineup League/i.test(await words(hold))), "sam out: asked first", await words(hold));
    await p.keyboard.press("Escape");
    check((await pool.query("SELECT count(*)::int AS n FROM league_memberships WHERE league_id = $1", [L.lineup])).rows[0].n === 4, "and not till it's held");
  });

  // From the game itself, and the links into a part.
  await as("alex", "from the game, and from a link", async (p, BASE) => {
    await p.goto(`${BASE}/show/${seasonId}/game/${L.lineup}`, { waitUntil: "load", timeout: 90000 });
    await p.locator("[data-game-page]").waitFor({ timeout: 45000 });
    await p.locator("[data-game-title] [data-game-menu-open]").click();
    await p.locator('[data-game-menu] [data-row="manage"]').click();
    await S.settled(p);
    check((await p.getByRole("button", { name: "Lineup League" }).count()) > 0, "from the game's ⋯, and back to the game by its name");
    for (const [line, part] of [["pace", "due"], ["lock", "due"], ["lineup", "team"], ["joining", "people"], ["length", "season"]]) {
      await S.open(p, { BASE, seasonId, leagueId: L.lineup, line });
      check(await until(async () => (await p.locator(`[data-board-sheet="${part}"]`).count()) === 1, 20000), `a link to its ${line} opens that part`);
    }
  });

  // Who's replaced, on the draft where a castaway is one team's. What's due in it is Tonight's and the game's own page's to say, never this one's.
  await as("alex", "somebody's out", async (p, BASE) => {
    await S.open(p, { BASE, seasonId, leagueId: L.outlast });
    check((await p.locator("[data-game-settings] [data-job]").count()) === 0 && !/to replace/.test(await words(p.locator("[data-game-settings]"))), "nothing over the block says what's due");
    const swaps = async () => (await setting(L.outlast, "waiverWindows"))?.swaps ?? 0;
    const was = await swaps();
    await S.part(p, "out");
    check((await p.locator('[data-board-sheet="out"] [data-row="week"]').count()) === 0, "there's no week to run: everybody picks as they go");
    await S.step(p, "waivers.swaps", 1);
    check((await S.done(p)) === "Saved" && (await swaps()) === was + 1, "one more swap: saved once the sheet's shut", `${was}, then ${await swaps()}`);
    await S.undo(p);
    check((await swaps()) === was, "and its Undo", `${await swaps()}`);
  });

  await as("riley", "who helps", async (p, BASE) => {
    await S.open(p, { BASE, seasonId, leagueId: L.lineup });
    check(JSON.stringify(await arrows(p)) === JSON.stringify(["due"]), "the one arrow is the lock's", (await arrows(p)).join());
    await S.part(p, "due");
    check((await S.lever(p, "pace").count()) === 0 && (await S.lever(p, "lock").count()) === 1, "that lock, and not when it's due");
    await S.pick(p, "lock", "locked");
    check((await S.done(p)) === "Saved" && (await state(L.lineup)).episodes.some((e) => e.lineupsLocked && !e.scoringEvents?.length), "shut now, by whoever helps");
    await S.undo(p);
    check((await p.locator("[data-rename-open]").count()) === 0, "its name isn't hers");
    await p.locator('[data-quiet] [data-row="rulebook"]').click();
    await p.locator("[data-rulebook]").waitFor({ timeout: 45000 });
    check((await p.locator('[data-row="freeze"]').count()) === 0, "nor is freezing the season");
  });

  await as("jordan", "who plays", async (p, BASE) => {
    await p.goto(`${BASE}/show/${seasonId}/game/${L.lineup}`, { waitUntil: "load", timeout: 90000 });
    await p.locator("[data-game-page]").waitFor({ timeout: 45000 });
    await p.locator("[data-game-title] [data-game-menu-open]").click();
    await p.locator('[data-game-menu] [data-row="manage"]').click();
    await S.settled(p);
    check((await arrows(p)).length === 0 && (await p.locator("[data-job]").count()) === 0, "it's hers to read: no arrows, nothing waiting on her");
    check((await p.locator("[data-game-settings] button[data-person]").count()) === 0, "nobody's face does anything");
    await S.part(p, "team");
    check((await p.locator("[data-board-sheet] [data-already]").count()) === 1 && (await p.locator("[data-board-sheet] [data-step]").count()) === 0, "a part says how it's set");
    await S.done(p, { saves: false });
    check((await p.locator('[data-quiet] [data-row="leave-game"]').count()) === 1, "and her way out");
  });

  if (!KEEP) await fixture.down(pool);
}

/** Somebody of a friend's is out and they haven't picked: whoever runs it picks for them, from their face. (replace-fixture.js: a couch of its own.) */
async function friend(pool) {
  const g = (await replaced.up(pool, [])).one;
  const b = await open({ user: "zt_rpsam", pass: replaced.PASSWORD, width: W, height: H, motion: "reduce" });
  const p = b.page;
  try {
    await S.open(p, { BASE: b.BASE, seasonId: g.seasonId, leagueId: g.leagueId });
    const rose = await S.person(p, "Rose");
    check(/Pick for them 1 to replace/.test(await words(rose)), "a friend who hasn't picked: it's on her sheet, and how many", await words(rose));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `friend-sheet-${W}.png`) });
    await rose.locator('[data-row="pick-for"]').click();
    const faces = p.locator("[data-pick-someone] [data-free] [data-pick]");
    await faces.first().waitFor({ timeout: 20000 });
    check((await faces.count()) >= 4 && !(await wide(p)), "whoever's free, over the settings", `${await faces.count()}`);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `friend-faces-${W}.png`) });
    await faces.first().click();
    await p.locator("[data-pick-done]").click();
    await p.locator("[data-pick-someone]").waitFor({ state: "detached", timeout: 10000 });
    check(await until(async () => { const x = await S.person(p, "Rose"); const said = await words(x); await p.keyboard.press("Escape"); await p.waitForTimeout(400); return !/Pick for them/.test(said); }), "picked: there's nobody left to replace for her");
    // Kim's an episode behind: that somebody of hers is out is news to her.
    const kim = await S.person(p, "Kim");
    check(!/Pick for them/.test(await words(kim)), "somebody behind: nothing's said of who she's lost");
    // (Its show's picture is another site's, which doesn't always let it be read.)
    const errors = b.errors.filter((e) => !/CORS policy|Failed to load resource: net::/.test(e));
    check(!errors.length, "sam · a friend's pick: no page errors", errors.slice(0, 3).join(" | "));
  } catch (e) {
    check(false, "sam · a friend's pick", e.message.split("\n").slice(0, 3).join(" "));
  } finally {
    await b.close();
    if (!KEEP) await replaced.down(pool);
  }
}

async function busy(pool) {
  const b = await shortGames.up(pool, { open: true });
  await as("alex", "a busy season", async (p, BASE) => {
    await p.goto(`${BASE}/show/${b.seasonId}/backstage/settings`, { waitUntil: "load", timeout: 90000 });
    await p.locator("[data-settings-list]").waitFor({ timeout: 45000 });
    check((await p.locator('[data-settings-fold^="ep-"]').count()) === 1 && (await p.locator('[data-settings-fold="done"]').count()) === 1, "Episode 20's games and the finished folded");
    check((await p.locator("[data-settings-list] > [data-rows=running] [data-settings-row]").count()) === 3, "Running: the three season games");
    await p.locator('[data-settings-fold="done"] button').first().click();
    await p.locator("[data-archive-all]").waitFor({ timeout: 20000 });
    check(/Put all 57 away/.test(await p.locator("[data-archive-all]").innerText()), "Put all 57 away");
    await p.locator("[data-archive-all]").click();
    await p.getByText(/Put away 57 finished games/).first().waitFor({ timeout: 30000 });
    const archived = async () => (await pool.query("SELECT count(*)::int AS n FROM leagues WHERE slug LIKE 'zt-nd-short-%' AND (state->'settings'->>'archivedAt') IS NOT NULL")).rows[0].n;
    check((await archived()) === 57, "every finished game put away, at once");
    const button = p.locator("[role=status]").getByRole("button", { name: "Undo" });
    await button.waitFor({ timeout: 10000 });
    await p.waitForTimeout(800);
    await button.click();
    // One game at a time, each settled again: 28 seconds for the 57 on a busy PC (BACKLOG 688).
    check(await until(async () => (await archived()) === 0, 90000), "the toast's Undo brings them all back");
    check(!(await wide(p)), "the list fits the screen");
  });
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  try {
    if (!ONLY || ONLY === "page") await page(pool);
    if (!ONLY || ONLY === "friend") await friend(pool);
    if (!ONLY || ONLY === "busy") await busy(pool);
  } finally {
    if (!KEEP) await shortGames.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
