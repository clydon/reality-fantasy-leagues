// Dev-only check for Getting it ready (docs/PLAN-getting-it-ready.md; src/lib/server/season-fill.ts, src/new/show/getting-ready.tsx),
// against the dev server, on new-fixture.js's couch with a stand-in for TVmaze (fake-listings.js) and for our bot (fake-bot.js),
// both reached through the dev server's headers.
//   In a real browser at --width (390 by default), alex adds ZT Love Shack (a brand-new show, 3 of 8 out) from Home's Add a show:
//   Where are you offers to look up all 3; Add plays the call sheet (how it's played, then the cast's faces, then the episodes'
//   tiles); Done, and Home has its poster; the show's header has the chip and the line, its Episodes
//   the filmstrip card, and the sheet as the job ends with a leg our bot couldn't find. Screenshots go to <outDir>.
//   API:
//   - the brand-new show made a game by itself (unreviewed, "by itself" in the desk's History), its cast in, what happened in
//     each aired episode filled in, each episode's results queued for the bot's clock;
//   - the clock asks for each: Leg 2 isn't found in its two tries, so it's done with 2 of 3 in, told once, the rest coming by
//     themselves; hours on the clock looks Leg 2 up again (watched-results.ts), it's in, and nobody's told again;
//   - a show that's a game with a season nobody's cast: the header says missing; started, our bot finds the cast and it's sent;
//   - our bot away: the job waits saying so; the free way, Ask ChatGPT yourself: the cast's question, a paste that can't be read
//     refused, the answer pasted and sent; the Contestants tab's casting wall while it waits (a screenshot);
//   - a brand-new show with our bot away: how it works pasted, its characters from the TV listing, set up with no bot; the
//     episodes' question asked and pasted;
//   - an answer that can't be read, three times: stopped partway, then Try again starts it over and it finishes;
//   - only someone who follows the season starts it; nothing to get, nothing written.
//   --only=mend (none of the above): a setup that used to stop for one word (2026-12-26): a scripted show's characters are in, with who plays them, before our bot has said
//   anything; a part of its season that left out whether its groups change is filled in, with no second ask; an answer that can't be used is asked for again, told what was
//   wrong; and one that was waiting for a look when the release started is finished by the clock, with nobody asked.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-getting-ready.js <outDir> [--width=390] [--keep] [--api]
//
// --api: the API half only. Brings new-fixture.js up and takes it down (--keep leaves it; its down removes the shows zt_nd people
// added, with their seasons and these jobs); touches zt rows only; refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api } = require("./browser");
const fixture = require("./new-fixture");
const Home = require("./home-ways");
const fakeListings = require("./fake-listings");
const fakeBot = require("./fake-bot");
const { skeletonOf } = require("./castle-fixture");
const { LIBRARY } = require("../../src/lib/game/formats/library/index.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-getting-ready runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-getting-ready.js <outDir> [--width=390] [--keep] [--api] [--only=mend]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const apiOnly = args.includes("--api");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clone = (v) => JSON.parse(JSON.stringify(v));
/** What's done to a stand-in's answer before it's sent (--only=mend). */
let mend = (b) => b;
const answerFrom = (id, show) => `Here's the rulebook:\n\`\`\`json\n${JSON.stringify(mend({ ...clone(LIBRARY[id].blocks), show }), null, 1)}\n\`\`\``;
const castAnswer = (people) => `\`\`\`json\n${JSON.stringify({ castaways: people.map(([name, group, two]) => ({ name, photoUrl: "", startingGroup: group, ...(two ? { two } : {}) })), sources: ["https://example.invalid/cast"] })}\n\`\`\``;
/** What happened, for every episode the recap prompt lists: about somebody it says is in it (one that names none of them is another show's:
 *  episode-recaps.ts aboutOthers). */
const recapAnswer = (prompt) => {
  const who = (prompt.match(/^Who's in this season: ([^,(\n]+)/m) || [, "Someone"])[1].trim();
  return JSON.stringify({ episodes: [...prompt.matchAll(/^- \w+ (\d+)/gm)].map((m) => ({ number: Number(m[1]), headline: `${who} has a night`, summary: `In episode ${m[1]} things happened to ${who}.` })) });
};
/** The ladder's answer for whatever moments the question lists: edge, most episodes; plus one moment the show has had before. */
const scoresAnswer = (prompt) =>
  JSON.stringify({
    schema: 1,
    scores: Object.fromEntries([...prompt.matchAll(/^- "([A-Za-z0-9]+)": /gm)].map((m) => [m[1], { rung: "edge", rarity: "mostEpisodes", why: "the stand-in says so" }])),
    add: [{ id: "ztLadderMoment", label: "Did the ZT ladder thing", rung: "earned", rarity: "someEpisodes", known: "pastSeasons", firstEpisode: 1, counted: "yesNo", answeredBy: "research", reliability: "usually" }],
    leftOut: [],
  });
/** An episode's full research from the question's own skeleton: a no to everything, but one thing the first person did. */
const legAnswer = (prompt) => {
  const { a, n } = skeletonOf(prompt);
  if (n === 2 && !legTwo) throw new Error("the stand-in can't find leg 2");
  for (const c of a.castaways) {
    for (const k of Object.keys(c)) if (c[k] === "unknown") c[k] = "no";
    Object.assign(c, { sources: ["https://example.invalid/recap"], confidence: "high" });
  }
  a.castaways[0][Object.keys(a.castaways[0]).find((k) => a.castaways[0][k] === "no" && k !== "leftTheGame")] = "yes";
  return `\`\`\`json\n${JSON.stringify(a)}\n\`\`\``;
};
let legTwo = false; // found, once hours have gone by
// (Its rules are The Amazing Race's, a show of teams of two: a row that names one person is no team there.)
const SHACK = ["Gia Heart", "Hal Rose", "Ivy Kiss", "Jon Date", "Kay Vow", "Lou Ring", "Max Flirt"].map((name) => [name, null, [{ name }, { name: `${name.split(" ")[0]}son Pair` }]]);
const ANSWERS = {
  "ZT Love Shack": { setup: () => answerFrom("the-amazing-race", "ZT Love Shack"), cast: () => castAnswer(SHACK), full: legAnswer },
  // A reality series' cast is asked of the chat too (a898437, 2026-11-05: names from the wiki, photos from the listings).
  "ZT Yacht Life": { setup: () => answerFrom("below-deck", "ZT Yacht Life"), cast: () => castAnswer([["Pia Deck", null], ["Quin Stew", null], ["Rae Bosun", null]]) },
  "ZT Drop Show": { setup: () => answerFrom("scrubs", "ZT Drop Show") },
};
const showIn = (prompt) => Object.keys(ANSWERS).find((name) => prompt.includes(name));

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const tv = await fakeListings.start();
  let garbage = 0;
  const bot = await fakeBot.start({
    delayMs: 300,
    answer: (prompt, kind) => {
      if (garbage > 0) {
        garbage--;
        return "I couldn't find anything about that.";
      }
      if (kind === "other" && /Search the web for what happened/.test(prompt)) return recapAnswer(prompt);
      // What scores (the step after how it's played): every moment the question lists, on "edge", one added.
      if (kind === "scores") return scoresAnswer(prompt);
      const fn = ANSWERS[showIn(prompt)]?.[kind];
      if (!fn) throw new Error(`no answer for ${kind} about ${showIn(prompt) ?? "?"}`);
      return fn(prompt);
    },
  });
  const headers = { "x-gys-listings": tv.url, "x-gys-bot": bot.url };
  let close = async () => {};
  try {
    const fx = await fixture.up(pool);
    const as = {};
    for (const who of ["alex", "riley", "casey"]) as[who] = await api({ user: `zt_nd_${who}`, pass: fixture.PASSWORD, headers });
    const add = async (who, listing, seenThrough = 0) => {
      const r = await as[who].call("POST", "/api/me/shows", { listing, seenThrough });
      if (r.status !== 200) throw new Error(`adding ${listing}: ${r.status} ${JSON.stringify(r.body)}`);
      return r.body.seasonId;
    };
    const state = async (sid) => (await as.alex.call("GET", `/api/seasons/${sid}/fill`)).body;
    const post = (who, sid, body) => as[who].call("POST", `/api/seasons/${sid}/fill`, body);
    /** Until the job's past `until` (polled as the page does, carrying on a run that stopped, as the page does). */
    const until = async (sid, ok, ms = 60000) => {
      const t0 = Date.now();
      let s = await state(sid);
      while (!ok(s) && Date.now() - t0 < ms) {
        if (s.due) await post("alex", sid, { action: "go" });
        await sleep(400);
        s = await state(sid);
      }
      return s;
    };
    const header = async (sid) => (await as.alex.call("GET", `/api/seasons/${sid}/space`)).body;
    const castOf = async (sid) => (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [sid])).rows.map((r) => r.name);
    const showOf = async (sid) => (await pool.query("SELECT s.* FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [sid])).rows[0];
    const summaries = async (sid) => (await pool.query("SELECT count(*)::int AS n FROM season_episodes WHERE season_id = $1 AND summary IS NOT NULL", [sid])).rows[0].n;
    /** Ready for another run now (the job waits a few minutes after a failed try). */
    const due = (sid) => pool.query("UPDATE season_fills SET tried_at = now() - interval '1 hour' WHERE season_id = $1", [sid]);

    // ---- what used to stop for one word ----
    if (args.includes("--only=mend")) {
      const setups = () => bot.asked.filter((x) => x.kind === "setup");
      const drop = await add("alex", 990004, 0);
      bot.down = true;
      await post("alex", drop, { action: "start", episodes: false });
      await until(drop, (s) => s.away);
      const there = (await pool.query("SELECT name, bio->>'playedBy' AS by FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [drop])).rows;
      check(there.length === 2 && there.every((x) => x.by), "a scripted show: its characters and who plays them are in while our bot's away", JSON.stringify(there));
      bot.down = false;
      mend = (b) => (b.season.phases.push({ id: "ztLater", name: "Later on", starts: { type: "announced" }, groups: { type: "couples", singular: "Pair" } }), b);
      await due(drop);
      const m1 = await until(drop, (s) => s.status !== "going" || !["rules", "cast"].includes(s.step));
      check(!!(await showOf(drop)).set_up_at && setups().length === 1, "a part that didn't say whether its groups change: a game at the first ask", JSON.stringify({ step: m1.step, asks: setups().length, message: m1.message }));
      const yacht = await add("alex", 990011, 0);
      let bad = 1;
      mend = (b) => (bad-- > 0 && delete b.cast.singular, b);
      await post("alex", yacht, { action: "start", episodes: false });
      await until(yacht, (s) => !s.asking && !s.due, 20000);
      const [job] = (await pool.query("SELECT tries, stuck_at, message FROM season_fills WHERE season_id = $1", [yacht])).rows;
      check(!job.stuck_at && job.tries === 1, "an answer that can't be used isn't left for somebody to look at", JSON.stringify(job));
      await due(yacht);
      await post("alex", yacht, { action: "go" });
      await until(yacht, (s) => s.status !== "going" || !["rules", "cast"].includes(s.step));
      const again = setups().at(-1)?.prompt ?? "";
      check(!!(await showOf(yacht)).set_up_at && setups().length === 3 && /answered this once and it couldn't be used: .*what one of them is called is missing/.test(again), "it's asked for again, told what was wrong, and it's a game", again.slice(-260));
      // One a release before this left waiting: its answer in, and good by today's check.
      mend = (b) => b;
      const love = await add("alex", 990003, 0);
      await pool.query("INSERT INTO show_setups (season_id, started_by, via, stage, rules_answer, cast_answer, cast_from) SELECT $1, started_by, 'bot', 'ready', $2, $3, 'chat' FROM season_fills WHERE season_id = $4", [love, answerFrom("the-amazing-race", "ZT Love Shack"), castAnswer(SHACK), yacht]);
      await pool.query("INSERT INTO season_fills (season_id, started_by, episodes, message, stuck_at) SELECT $1, started_by, false, 'ChatGPT''s answer needs a look before it''s a game.', now() - interval '1 day' FROM season_fills WHERE season_id = $2", [love, yacht]);
      const was = setups().length;
      const clock = await fetch(`${require("./browser").BASE}/api/cron/bot-research`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}`, ...headers } });
      check(clock.status === 200 && !!(await showOf(love)).set_up_at && (await castOf(love)).length === 7 && setups().length === was, "one that was waiting for a look: the clock finishes it, with nobody asked", `${clock.status} ${(await castOf(love)).length} ${setups().length - was} ${(await clock.text()).slice(0, 200)}`);
      return;
    }

    // ---- in a browser: Add a show, and it gets ready ----
    let shack;
    let sheet = null; // its call sheet, left open while the clock asks
    if (!apiOnly) {
      bot.delayMs = 3500;
      const A = await open({ user: "zt_nd_alex", pass: fixture.PASSWORD, width, motion: "on", headers });
      close = A.close;
      const page = A.page;
      await page.context().addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = "nextjs-portal{display:none!important}";
          document.head.appendChild(s);
        });
      });
      let n = 0;
      const shot = async (name) => page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}.png`) });
      await page.goto(`${A.BASE}/home`);
      await page.locator("[data-add-show-poster]").click();
      await page.locator("[data-add-input]").fill("ZT Love Shack");
      const row = page.locator('[data-hit="ZT Love Shack"]').first();
      await row.waitFor({ timeout: 20000 });
      await row.click();
      await page.locator("[data-episode]").first().waitFor({ timeout: 20000 });
      check((await page.locator("[data-episode]").count()) === 3 && !/what happened/i.test(await page.locator("[role=dialog][data-open]").innerText()), "How far are you: the three that are out, and nothing about looking them up (it just happens)");
      await shot("how-far");
      await page.locator("[data-where-save]").click();
      await page.locator("[data-added-ready]").waitFor({ timeout: 20000 });
      await page.waitForTimeout(1200);
      await shot("call-sheet-rules");
      const line0 = await page.locator("[data-call-line]").textContent();
      check(/Reading how it's played|Finding the/.test(line0 ?? ""), "the call sheet: what's happening now", line0);
      check((await page.locator('[data-slate="rules"]').count()) === 1 && (await page.locator('[data-slate="cast"]').count()) === 1 && (await page.locator('[data-slate="episodes"]').count()) === 1, "a slate a step: how it's played, the cast, the episodes");
      check((await page.locator("[data-fill-paste]").count()) === 1, "Ask ChatGPT yourself is on the step it's on");
      check((await page.locator('[data-slate][data-state="working"] [data-cue]').count()) === 1 && (await page.locator('[data-slate][data-state="next"]').count()) >= 1, "the working step's cue bar (an estimate), the steps to come ghosted");
      check(/about|any moment/i.test((await page.locator("[data-call-line]").textContent()) ?? ""), "the line says roughly how long", await page.locator("[data-call-line]").textContent());
      await page.locator('[data-slate="cast"][data-state="working"]').waitFor({ timeout: 30000 });
      await page.waitForTimeout(900);
      await shot("call-sheet-cast");
      await page.locator('[data-frames="in"]').waitFor({ timeout: 30000 });
      await page.waitForTimeout(900);
      await shot("call-sheet-faces");
      shack = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990001 ORDER BY ss.season_number DESC LIMIT 1")).rows[0].id;
      // Continue in background, and it's on Home (its poster says nothing of getting ready: BACKLOG 673).
      await page.locator("[role=dialog][data-open] [aria-label=Close]").click();
      await Home.tune(page, shack);
      await shot("home");
      await page.goto(`${A.BASE}/show/${shack}/episodes`);
      await page.locator("[data-ready-chip]").waitFor({ timeout: 30000 });
      await page.waitForTimeout(1500);
      await shot("show-header-chip");
      check((await page.locator("[data-ready-line]").count()) === 1, "the show's header: the chip and the line in the show's colour");
      await page.locator("[data-episodes-coming], [data-tile]").first().waitFor({ timeout: 30000 }).catch(() => null);
      await page.waitForTimeout(4000);
      await shot("episodes-filmstrip");
      await page.locator("[data-ready-chip]").click();
      await page.locator("[data-getting-ready-sheet]").waitFor({ timeout: 10000 });
      await page.waitForTimeout(700);
      await shot("sheet-from-header");
      const browse = (await page.locator("[data-browse]").count()) ? await page.locator("[data-browse]").innerText() : "";
      check(/You don.t have to wait/.test(browse) && /We.ll tell you when it.s all in, about .+ for/.test(browse), "once the first is in: nobody has to wait, and about how long the rest are", browse);
      check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), "nothing wider than the screen");
      check(!A.errors.length, "no page errors", A.errors.slice(0, 3).join(" | "));
      sheet = { page, shot, errors: A.errors };
      bot.delayMs = 300;
    } else {
      shack = await add("alex", 990001, 1);
      const s = await post("alex", shack, { action: "start", episodes: true });
      check(s.status === 200 && s.body.status === "going" && s.body.steps.map((x) => x.key).join() === "rules,scores,cast,episodes", "started: going, four steps", JSON.stringify(s.body).slice(0, 200));
    }

    // ---- what it made ----
    const s1 = await until(shack, (s) => (s.steps[1]?.state === "done" && s.episodes.length > 0 && s.episodes.every((e) => e.state === "half")) || s.status === "stuck");
    check(s1.steps.map((x) => x.state).join() === "done,done,done,working", "the brand-new show: how it's played, what scores and the cast in, the episodes' results still to come", JSON.stringify(s1.steps));
    const scored = (await pool.query("SELECT r.provenance->>'ladderAt' AS at, r.blocks FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id WHERE ss.id = $1", [shack])).rows[0];
    check(!!scored?.at && (scored.blocks.customMoments || []).some((m) => m.id === "ztLadderMoment") && Object.values(scored.blocks.points || {}).some((v) => v === 1 || (v && v.exclusive === 1)), "what scores: priced on the ladder by itself, the added moment in, provenance says when", JSON.stringify(scored && { at: scored.at, points: scored.blocks.points }).slice(0, 200));
    const show1 = await showOf(shack);
    check(!!show1.set_up_at && show1.kind === "competition", "it's a game now, by itself", `${show1.set_up_at} ${show1.kind}`);
    const { rows: book } = await pool.query("SELECT r.review_status, r.provenance FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id WHERE ss.id = $1", [shack]);
    check(book[0]?.review_status === "unreviewed" && book[0].provenance.auto === true, "its rulebook: new until another couch checks it, made by itself", JSON.stringify(book[0]));
    // Its own line, then What scores' (the ladder's values, applied by itself) on top of it.
    const { rows: hist } = await pool.query("SELECT text FROM admin_changes WHERE entity = 'rulebook' ORDER BY created_at DESC LIMIT 4");
    check(hist.some((h) => /ZT Love Shack 1 made a game \(by itself, as it was added\)/.test(h.text)) && hist.some((h) => /Fixed a mistake: What scores: the ladder's values/.test(h.text)), "the desk's History says so, and that the ladder priced it", hist.map((h) => h.text).join(" | "));
    check((await castOf(shack)).length === 7 && s1.cast.count === 7 && s1.cast.faces[0].name === "Gia Heart", "its cast: all 7, the call sheet's faces too");
    check((await summaries(shack)) === 3, "what happened in each of the 3 aired episodes, filled in");
    const { rows: asks } = await pool.query("SELECT episode_number FROM research_asks WHERE season_id = $1 ORDER BY 1", [shack]);
    check(asks.map((a) => a.episode_number).join() === "1,2,3" && s1.status === "going" && s1.episodes.every((e) => e.state === "half"), "each episode's results queued for the bot's clock: still going, the tiles half lit", `${asks.length} ${s1.status} ${JSON.stringify(s1.episodes)}`);
    check((await header(shack)).filling === "going", "the header says going while the results come in");
    check((await pool.query("SELECT bool_and(quiet) AS q FROM research_asks WHERE season_id = $1", [shack])).rows[0].q === true, "the job's own asks are quiet: no notification an episode");
    // The bot's clock asks for them one at a time, as the bot's machine calls it (`minutes` on from now: a second try waits two).
    if (!process.env.CRON_SECRET) throw new Error("CRON_SECRET isn't in .env.local: the bot's clock route needs it");
    const clock = async (minutes) =>
      (await fetch(`${require("./browser").BASE}/api/cron/bot-research?now=${encodeURIComponent(new Date(Date.now() + minutes * 60_000).toISOString())}`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}`, ...headers } })).json();
    const told = async () => (await pool.query("SELECT title, body, link FROM notifications WHERE user_id = $1 AND type = 'researchDone' AND key = $2", [fx.users.alex, `ready:${shack}`])).rows;
    const ran = [];
    for (let i = 0; i < 6; i++) {
      const r = await clock(3 * i);
      if (r.job?.slot !== "asked") break;
      ran.push(`${r.job.episode} ${r.ok ? "in" : "not found"}`);
    }
    check(ran.join(", ") === "1 in, 2 not found, 2 not found, 3 in", "the clock asks for each leg's results; Leg 2 isn't found, twice", ran.join(", "));
    const REST = "2 of 3 legs are in";
    if (sheet) {
      await sheet.page.locator('[data-call-sheet="done"]').waitFor({ timeout: 30000 });
      await sheet.page.waitForTimeout(900);
      await sheet.shot("sheet-two-of-three");
      const line = await sheet.page.locator("[data-call-line]").textContent();
      check(line === `${REST}. The rest come in by themselves.`, "the sheet says how many are in, and that the rest come by themselves", line);
      check((await sheet.page.locator('[data-slate="episodes"]').innerText()).includes("2/3"), "and its episodes' slate 2/3");
      check(!sheet.errors.length && !(await sheet.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), "no page errors, nothing wider than the screen", sheet.errors.slice(0, 3).join(" | "));
      await close();
      close = async () => {};
    }
    let bell = [];
    for (let i = 0; i < 25 && !bell.length; i++) {
      bell = await told();
      if (!bell.length) await sleep(200);
    }
    check(bell.length === 1 && /ZT Love Shack 1 is ready/.test(bell[0].title) && bell[0].body === `${REST}, each there once you've seen it. The rest come in by themselves.` && bell[0].link === `/show/${shack}/episodes`, "one notification, to whoever added it, that says the same", JSON.stringify(bell));
    let s1b = await state(shack);
    check(s1b.status === "done" && s1b.episodes.map((e) => e.in).join() === "true,false,true" && (await header(shack)).filling === null, "it's done, and the header says nothing", `${s1b.status} ${JSON.stringify(s1b.episodes)}`);
    // Hours on: other shows here may have look-ups of their own, one a call.
    legTwo = true;
    let later = null;
    for (let i = 0; i < 12 && !later; i++) {
      const r = await clock(7 * 60);
      if (!r.job && !r.recaps && !r.names) break;
      if (r.job?.seasonId === shack) later = r;
    }
    check(later?.job.slot === "watched" && later.job.episode === 2 && later.ok === true, "hours on, the clock looks Leg 2 up again by itself, and it's in", JSON.stringify(later)?.slice(0, 300));
    s1b = await state(shack);
    check(s1b.episodes.every((e) => e.in) && s1b.episodes.every((e) => e.state === "done"), "all three are in now", JSON.stringify(s1b.episodes));
    check((await told()).length === 1, "told once, never again");
    const stillAlex = (await pool.query("SELECT started_by FROM season_fills WHERE season_id = $1", [shack])).rows[0]?.started_by;
    check(stillAlex === fx.users.alex, "the job is alex's");

    // ---- a show that's a game, a season nobody's cast ----
    const unCast = async () => {
      await pool.query("DELETE FROM season_cast_answers WHERE season_id = $1", [shack]);
      await pool.query("DELETE FROM season_cast WHERE season_id = $1", [shack]);
      await pool.query("UPDATE show_seasons SET cast_approved_at = NULL, cast_approved_by = NULL, cast_size = NULL WHERE id = $1", [shack]);
      await pool.query("DELETE FROM season_fills WHERE season_id = $1", [shack]);
    };
    await unCast();
    check((await header(shack)).filling === "missing", "a game's season with nobody in its cast and no job: missing");
    check((await post("casey", shack, { action: "start" })).status === 403, "someone who doesn't follow it can't start it");
    const asked0 = bot.asked.length;
    await post("alex", shack, { action: "start", episodes: false });
    const s2 = await until(shack, (s) => s.status !== "going");
    check(s2.status === "done" && (await castOf(shack)).length === 7 && s2.steps.map((x) => x.key).join() === "rules,scores,cast", "our bot found who's in it and it was sent (the episodes left)", JSON.stringify(s2.steps));
    check(bot.asked.slice(asked0).map((q) => q.kind).join() === "cast", "it asked only for the cast", bot.asked.slice(asked0).map((q) => q.kind).join());
    const { rows: ans } = await pool.query("SELECT source, sent_at IS NOT NULL AS sent FROM season_cast_answers WHERE season_id = $1", [shack]);
    check(ans.length === 1 && ans[0].source === "bot" && ans[0].sent, "the answer is kept, sent, as the desk's would be");
    const again = await post("alex", shack, { action: "start", episodes: false });
    check(again.body.status === "done" && (await pool.query("SELECT done_at FROM season_fills WHERE season_id = $1", [shack])).rows[0].done_at, "nothing left to get: starting it again writes nothing new");

    // ---- our bot away: the free way ----
    await unCast();
    bot.down = true;
    await post("alex", shack, { action: "start", episodes: false });
    const s3 = await until(shack, (s) => s.away);
    check(s3.status === "going" && s3.away && s3.step === "cast", "our bot's away: it waits on the cast, saying so", JSON.stringify({ away: s3.away, step: s3.step }));
    const q3 = (await as.alex.call("GET", `/api/seasons/${shack}/fill?prompt=1`)).body;
    check(q3.step === "cast" && /List the full starting cast of/.test(q3.prompt ?? ""), "Ask ChatGPT yourself: the cast's question", (q3.prompt ?? JSON.stringify(q3)).slice(0, 120));
    check((await post("alex", shack, { action: "paste", answer: "Sorry, I can't help with that." })).status === 400, "an answer nobody can be read from is refused");
    if (!apiOnly) {
      const B = await open({ user: "zt_nd_alex", pass: fixture.PASSWORD, width, motion: "on", headers });
      close = B.close;
      await B.page.goto(`${B.BASE}/show/${shack}/cast`);
      await B.page.locator("[data-cast-coming]").waitFor({ timeout: 30000 });
      await B.page.waitForTimeout(1200);
      await B.page.screenshot({ path: path.join(out, "20-cast-coming-bot-away.png") });
      check((await B.page.locator("[data-cast-coming-paste]").count()) === 1, "the Contestants tab: the casting wall, and Ask ChatGPT yourself");
      await B.page.locator("[data-cast-coming-paste]").click();
      await B.page.locator('[data-ask-ai="fill-cast"]').waitFor({ timeout: 15000 });
      await B.page.waitForTimeout(800);
      await B.page.screenshot({ path: path.join(out, "21-ask-chatgpt-yourself.png") });
      check(!B.errors.length, "no page errors", B.errors.slice(0, 3).join(" | "));
      await close();
      close = async () => {};
    }
    const p3 = await post("alex", shack, { action: "paste", answer: castAnswer(SHACK) });
    check(p3.status === 200 && (await castOf(shack)).length === 7, "pasted: the cast's in", JSON.stringify(p3.body).slice(0, 160));
    const s3b = await until(shack, (s) => s.status !== "going");
    check(s3b.status === "done", "and the job's done with no bot", s3b.status);

    // ---- a brand-new show, our bot away ----
    const drop = await add("alex", 990004, 0);
    await post("alex", drop, { action: "start", episodes: true });
    const s4 = await until(drop, (s) => s.away);
    check(s4.away && s4.step === "rules", "a brand-new show: waiting on how it's played", JSON.stringify({ away: s4.away, step: s4.step }));
    const q4 = (await as.alex.call("GET", `/api/seasons/${drop}/fill?prompt=1`)).body;
    check(q4.step === "rules" && /ZT Drop Show/.test(q4.prompt ?? ""), "its question is how it works", (q4.prompt ?? JSON.stringify(q4)).slice(0, 80));
    await post("alex", drop, { action: "paste", answer: answerFrom("scrubs", "ZT Drop Show") });
    const s4a = await until(drop, (s) => s.step === "scores" || s.status !== "going");
    const show4 = await showOf(drop);
    check(!!show4.set_up_at && (await castOf(drop)).length === 2, "pasted how it works: its characters from the TV listing, a game with no bot", `${show4.set_up_at} ${(await castOf(drop)).join()}`);
    check(s4a.step === "scores" && s4a.away, "then what scores waits for our bot too", JSON.stringify({ step: s4a.step, away: s4a.away }));
    const q4b = (await as.alex.call("GET", `/api/seasons/${drop}/fill?prompt=1`)).body;
    check(q4b.step === "scores" && /which rung of the ladder below each moment stands on/.test(q4b.prompt ?? ""), "what scores' question: the ladder", (q4b.prompt ?? "").slice(0, 80));
    await post("alex", drop, { action: "paste", answer: scoresAnswer(q4b.prompt) });
    const scored4 = (await pool.query("SELECT r.provenance->>'ladderAt' AS at FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id WHERE ss.id = $1", [drop])).rows[0];
    check(!!scored4?.at, "pasted what scores: priced on the ladder, no bot", JSON.stringify(scored4));
    const s4b = await until(drop, (s) => s.step === "episodes" || s.status !== "going");
    check(s4b.step === "episodes" && s4b.away, "then the episodes wait for our bot too", JSON.stringify({ step: s4b.step, away: s4b.away }));
    const q5 = (await as.alex.call("GET", `/api/seasons/${drop}/fill?prompt=1`)).body;
    check(q5.step === "episodes" && /Search the web for what happened/.test(q5.prompt ?? ""), "the episodes' question", (q5.prompt ?? "").slice(0, 80));
    await post("alex", drop, { action: "paste", answer: recapAnswer(q5.prompt) });
    check((await summaries(drop)) === 4, "pasted: what happened in all 4");
    bot.down = false;

    // ---- an answer that can't be read, three times ----
    const yacht = await add("alex", 990011, 0);
    garbage = 99;
    await post("alex", yacht, { action: "start", episodes: false });
    let s6 = await until(yacht, (s) => !s.asking && (s.status === "stuck" || s.step !== "rules" || !s.due), 20000);
    for (let i = 0; i < 4 && s6.status !== "stuck"; i++) {
      await due(yacht);
      await post("alex", yacht, { action: "go" });
      await sleep(800);
      s6 = await until(yacht, (s) => !s.asking, 20000);
    }
    check(s6.status === "stuck" && !!s6.message && (await header(yacht)).filling === "stuck", "three tries: stopped partway, saying why", JSON.stringify({ status: s6.status, message: s6.message }));
    garbage = 0;
    await post("alex", yacht, { action: "retry" });
    const s6b = await until(yacht, (s) => s.status !== "going");
    // ---- a newer season than any here can be added (search, the user's Challenge 42 case) ----
    if (!apiOnly) {
      // ZT Love Shack's season 1 here, finished, while its listing runs on: the listing is offered too, as its latest season.
      await pool.query("UPDATE show_seasons SET status = 'completed' WHERE id = $1", [shack]);
      const C = await open({ user: "zt_nd_riley", pass: fixture.PASSWORD, width, motion: "off", headers });
      close = C.close;
      await C.page.goto(`${C.BASE}/home`);
      await C.page.locator("[data-add-show-poster]").click();
      await C.page.locator("[data-add-input]").fill("ZT Love Shack");
      await C.page.locator('[data-hit-season="ZT Love Shack 1"]').first().waitFor({ timeout: 20000 }).catch(() => null);
      const kinds = await C.page.locator("[data-hit]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-hit")}:${e.getAttribute("data-hit-kind")}:${/Latest season/.test(e.textContent ?? "")}`));
      check(kinds.length === 1 && kinds[0].startsWith("ZT Love Shack:season"), "a linked show whose seasons here are finished: one row, its newer seasons in the picker a tap opens", kinds.join(" | "));
      // The season's deleted (on the desk) after the list was read: picking it adds it from its TV listing instead.
      await pool.query("DELETE FROM show_seasons WHERE id = $1", [shack]);
      await C.page.locator('[data-hit-season="ZT Love Shack 1"]').first().click();
      await C.page.locator("[data-where-save]").waitFor({ timeout: 20000 });
      await C.page.locator("[data-where-save]").click();
      await C.page.locator("[data-added-ready]").waitFor({ timeout: 20000 }).catch(() => null);
      const again = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990001")).rows;
      check((await C.page.locator("[data-added-ready]").count()) === 1 && again.length === 1 && again[0].id !== shack, "a season deleted since the list was read: added from its TV listing instead, not 'Season not found'", `${again.length}`);
      await close();
      close = async () => {};
    }

    check(s6b.status === "done" && !!(await showOf(yacht)).set_up_at && (await castOf(yacht)).length > 0, "Try again: it starts over and finishes", JSON.stringify({ ...s6b, cast: s6b.cast.count, episodes: undefined, artUrl: undefined, backdropUrl: undefined }));
    if (s6b.status !== "done") console.log("   job:", JSON.stringify((await pool.query("SELECT * FROM season_fills WHERE season_id = $1", [yacht])).rows[0]), "\n   setup:", JSON.stringify((await pool.query("SELECT stage, asking_at, message, rules_answer IS NOT NULL AS rules, cast_answer IS NOT NULL AS cast FROM show_setups WHERE season_id = $1 ORDER BY created_at DESC", [yacht])).rows));
  } catch (e) {
    failures++;
    console.log("FAIL  threw:", e.stack || e);
  } finally {
    await close().catch(() => {});
    await tv.close();
    await bot.close();
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
