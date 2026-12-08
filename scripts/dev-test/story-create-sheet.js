// Dev-only test bank: Start a game's sheet (docs/PLAN-create-a-game.md step B1: the header, say it with examples, chips, squares with
// Your own last, Every kind of game as tiles) and its setup (step B2: frames s1–s23, b4: the sentence with slots, Add a question, Your
// own question, who settles it, More rules, the parts in order, Back keeping every choice) in each situation, for its screenshot story and its check. Real renders at a phone's
// size on a dev server reading a database with real seasons (rfl_castprops: Survivor 51 mid-season, Below Deck 13 with no results
// yet, The Challenge 42 all aired, and the stand-in sports seasons check-sports-couch.js leaves), as zt_nd_alex on gallery-fixture.js's
// couch. Each frame keeps <id>.jpg (the first view), <id>.full.jpg (the whole sheet when it scrolls) and <id>.txt (its words); OVERLAP
// lines and overlaps.json list words drawn over words (DESIGN-PROCESS.md); index.json each frame's measures. A frame it can't reach
// prints SKIP. Round 24's frames of today's app (the before) are in .ui-atlas/stories/create-a-game/before.
//
//   A dev server on the real-seasons database, its AI keys blanked (Make it then shows our AI away, never a paid ask):
//     NEXT_DIST_DIR=.next-real AUTH_DATABASE_URL=<…/rfl_castprops> BETTER_AUTH_URL=http://localhost:3012 ANTHROPIC_API_KEY= \
//       LLM_BROWSER_API_URL= LLM_BROWSER_API_KEY= npx next dev -p 3012
//   node scripts/dev-test/story-create-sheet.js [--db=rfl_castprops] [--base-url=http://localhost:3012]
//        [--out=.ui-atlas/stories/create-sheet/after] [--only=<regex on the frame id>] [--width=390 --height=844] [--keep]
//        [--league=football/nfl | --no-sport]   the sport's frames on ESPN's own league (public data, no key; it makes that league's
//                    season in --db when it isn't there yet, as Add a show would)
//
// Brings gallery-fixture.js up in --db and takes it down after (--keep leaves it). zt rows only; refuses a non-local database. Never run
// two checks on new-fixture.js's couch at once on the same database.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
process.env.BASE = opt("base-url", process.env.BASE || "http://localhost:3012");
const BASE = process.env.BASE;
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const galleryFixture = require("./gallery-fixture");

const OUT = path.resolve(opt("out", ".ui-atlas/stories/create-sheet/after"));
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const ONLY = opt("only", null);
const DB0 = process.env.AUTH_DATABASE_URL || "";
const DB = DB0.replace(/\/([^/?]+)(\?.*)?$/, (m, d, q) => `/${opt("db", "rfl_castprops")}${q ?? ""}`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-create-sheet runs against a local database only");
fs.mkdirSync(OUT, { recursive: true });

const wanted = (id) => !ONLY || new RegExp(ONLY).test(id);
const wait = (p, ms) => p.waitForTimeout(ms);
const top = (p) => p.locator('[role="dialog"]:visible').last();
const OVERLAPS = [];
const INDEX = [];

/** One frame: the first view, its words and overlaps, then the sheet laid out whole when it scrolls. */
async function shoot(p, id, note, { full = true } = {}) {
  const base = path.join(OUT, id);
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await wait(p, 500);
  const face = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Archivo" && f.status === "loaded"); }).catch(() => false);
  if (!face) throw new Error("Archivo never loaded (is the dev server mid-recompile?)");
  const hits = await overlapsIn(p, H).catch(() => []);
  OVERLAPS.push({ frame: id, hits });
  for (const h of hits) console.log(`OVERLAP ${id}: "${h[0]}" over "${h[1]}"`);
  await p.screenshot({ path: base + ".jpg", type: "jpeg", quality: 86 });
  fs.writeFileSync(base + ".txt", (await top(p).count()) ? await top(p).innerText() : await p.evaluate(() => document.body.innerText));
  const tall = full
    ? await p.evaluate(() => {
        const d = [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.getBoundingClientRect().height > 0).at(-1);
        const sc = d && [...d.querySelectorAll("div")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4);
        return d && sc ? d.getBoundingClientRect().height + (sc.scrollHeight - sc.clientHeight) : 0;
      })
    : 0;
  if (tall) {
    await p.setViewportSize({ width: W, height: Math.ceil(tall) + 80 });
    const style = await p.addStyleTag({ content: '[role="dialog"]{max-height:none!important} [role="dialog"] .overflow-y-auto{overflow:visible!important} [role="dialog"] .sticky{position:static!important}' });
    await wait(p, 500);
    const box = await top(p).boundingBox();
    if (box) await p.screenshot({ path: base + ".full.jpg", type: "jpeg", quality: 82, clip: { x: 0, y: Math.max(0, box.y), width: W, height: Math.ceil(box.height) } });
    await style.evaluate((e) => e.remove());
    await p.setViewportSize({ width: W, height: H });
    await wait(p, 300);
  }
  INDEX.push({ id, note, full: !!tall, overlaps: hits.length });
  console.log(`SHOT ${id}${tall ? " + whole" : ""}`);
}

let PAGE = null;
async function frame(id, note, fn, o) {
  if (!wanted(id)) return;
  try {
    const r = await fn();
    if (r === false) throw new Error("not reachable on this build");
    await shoot(PAGE, id, note, o);
  } catch (e) {
    const why = String((e && e.message) || e).split("\n")[0].slice(0, 200);
    console.log(`SKIP ${id}: ${why}`);
    INDEX.push({ id, note, skipped: why });
  }
}

/** Start a game on a season's Games tab, waiting for the sheet's squares (and a show's faces). */
async function sheet(p, seasonId) {
  // A sport's sheet opens from its league's Games tab (the league as ESPN names it, "football/nfl"); a show's from its season's.
  await p.goto(seasonId.includes("/") ? `${BASE}/league/${seasonId}/games` : `${BASE}/show/${seasonId}/games`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.removeItem("gys_saved_games"));
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  // The Games tab's own Start a game (Tonight's "a game for the next episode" row opens every game on one episode).
  await p.locator("[data-start-row], [data-play-start], [data-games-every]").first().waitFor({ timeout: 90000 });
  const own = p.locator('[data-start-row="start"], [data-play-start]');
  const start = (await own.count()) ? own.first() : p.locator("[data-start-row], [data-play-start], [data-games-every]").first();
  await start.click();
  await p.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
  await p.locator("[data-gallery-menu] [data-gallery-base] img").first().waitFor({ timeout: 15000 }).catch(() => {});
  await wait(p, 700);
}
const tap = async (p, sel) => {
  const el = p.locator(sel).first();
  await el.scrollIntoViewIfNeeded().catch(() => {});
  await el.click();
  await wait(p, 450);
};

async function main() {
  const pool = new Pool({ connectionString: DB });
  let browser = null;
  let espn = null;
  try {
    const fx = await galleryFixture.up(pool);
    const S = Object.fromEntries(fx.seasons.map((s) => [s.label.startsWith("Survivor") ? "s51" : s.label.startsWith("Below") ? "bd13" : s.label.startsWith("Challenge") || s.label.startsWith("The Challenge") ? "c42" : s.label === "ZT Eagles" ? "nfl" : s.label === "ZT Sixers" ? "nba" : "t5", s.id]));
    console.log(`[fixture] couch ${fx.couchId}; seasons ${JSON.stringify(S)}`);
    // A sport's teams' marks come from ESPN's lists: the stand-in check-sports-couch.js uses, so its seasons show their own codes.
    try {
      const { TEAMS, EVENTS, LEAGUE_NAMES } = require("./check-sports-couch");
      espn = await require("./fake-espn").start({ teams: TEAMS, leagues: LEAGUE_NAMES, events: EVENTS });
    } catch (e) {
      console.log(`[espn] the stand-in didn't start: ${String(e.message || e).slice(0, 200)}`);
    }
    browser = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: W, height: H, motion: "off", headers: espn ? { "x-gys-sports": espn.url } : undefined });
    const p = browser.page;
    PAGE = p;
    // The couch's names as a couch's own would read: the fixture's prefix dropped from what the page reads (nothing in the database).
    await p.route("**/api/**", async (route) => {
      const res = await route.fetch().catch(() => null);
      if (!res) return route.abort();
      if (!(res.headers()["content-type"] || "").includes("json")) return route.fulfill({ response: res });
      return route.fulfill({ response: res, body: (await res.text()).replace(/"zt_nd_([a-z]+)"/g, '"$1"') });
    });
    p.on("pageerror", (e) => console.log(`PAGEERROR ${e.message.split("\n")[0].slice(0, 200)}`));

    // ---- Survivor 51, mid-season ----
    await frame("a1-menu", "Survivor 51 · the sheet as it opens: For now", () => sheet(p, S.s51));
    await frame("a2-typed", "Say it, typed: Make it appears, the examples step aside", async () => {
      await sheet(p, S.s51);
      await p.locator("[data-gallery-say]").fill("over under on how many votes the next person voted out gets, 5.5");
      await wait(p, 300);
    }, { full: false });
    await frame("a3-try", "An example tapped: it fills the field, nothing sent", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-try] >> nth=1");
    }, { full: false });
    for (const [id, chip] of [["a4-fantasy", "fantasy"], ["a5-picks", "picks"], ["a6-questions", "questions"], ["a7-bets", "bets"], ["a8-party", "party"], ["a9-saved", "saved"]])
      await frame(id, `The ${chip} chip: its squares, Your own last`, async () => {
        await sheet(p, S.s51);
        await tap(p, `[data-gallery-chip="${chip}"]`);
        await wait(p, 400);
      });
    await frame("a10-own", "Your own tapped: say it asks for your question, in your words", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-own]");
      await wait(p, 600);
    }, { full: false });
    await frame("a11-ou-open", "The over/under square opens the game it drew (Set it up: B2's to redraw)", async () => {
      await sheet(p, S.s51);
      await tap(p, '[data-gallery-base="overunder"]');
      await p.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
    }, { full: false });
    await frame("a12-back", "Back from a game: the chip you were on is kept", async () => {
      await sheet(p, S.s51);
      await tap(p, '[data-gallery-chip="questions"]');
      await tap(p, '[data-gallery-base="sheet"]');
      await p.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await tap(p, '[role="dialog"] [data-sheet-back], [role="dialog"] button[aria-label^="Back"], [role="dialog"] button:has-text("All games")');
      await p.locator("[data-gallery-menu=questions]").waitFor({ timeout: 10000 });
    }, { full: false });
    await frame("a13-make", "Make it: our AI reads the words (here it's switched off, so it says it's away; your words are kept)", async () => {
      await sheet(p, S.s51);
      await p.locator("[data-gallery-say]").fill("over under on votes against the next boot, 5.5");
      await tap(p, "[data-gallery-say-go]");
      await p.locator("[data-gallery=describe]").waitFor({ timeout: 20000 });
      await wait(p, 2500);
    }, { full: false });
    // ---- B2, the setup (docs/PLAN-create-a-game.md; mock frames a-ou, a-ou-what, a-ou-ownwords, a-ou-rules, a-add, a-own,
    // d-fantasy, d-scoring, d-win, d-qtwists, d-bank, d-more) ----
    const setup = async (pp, base, chip = null) => {
      await sheet(pp, S.s51);
      if (chip) await tap(pp, `[data-gallery-chip="${chip}"]`);
      await tap(pp, `[data-gallery-base="${base}"]`);
      await pp.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await wait(pp, 800);
    };
    const undoToast = (pp) => tap(pp, '[data-toast] button:has-text("Undo")');
    const pickWhat = async (pp, id) => {
      if (!(await pp.locator(`[data-setup-pick=what] [data-option="${id}"]`).count())) await tap(pp, "[data-setup-more-moments]");
      await tap(pp, `[data-setup-pick=what] [data-option="${id}"]`);
    };
    const backBtn = '[role="dialog"] [data-sheet-back]';
    await frame("s1-ou", "The over/under's setup: the question as a sentence with slots, its rows, the last five you've seen, who settles it", () => setup(p, "overunder"));
    await frame("s2-ou-what", "A slot tapped: What's counted opens in place, the show's moments with their usual, then your own words", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-slot=what]");
    }, { full: false });
    await frame("s3-ou-idols", "Idols played picked by mistake: the sentence, the line's usual and its chart follow", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-slot=what]");
      await pickWhat(p, "idolPlayed");
      await p.locator("[data-setup-sentence]").evaluate((e) => e.scrollIntoView({ block: "start" }));
    }, { full: false });
    await frame("s4-ou-line", "Back to Votes against, then the line up to 6.5: the chart and the summary say it", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-slot=what]");
      await pickWhat(p, "idolPlayed");
      await pickWhat(p, "votes");
      await tap(p, "[data-setup-row=what]");
      await tap(p, '[data-setup-stepper=line] button[aria-label^="Raise"]');
      await p.locator("[data-setup-row=line]").evaluate((e) => e.scrollIntoView({ block: "center" }));
    }, { full: false });
    await frame("s5-ou-about", "About opened: the next one voted out, everyone added up, or one of them", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-slot=about]");
      await p.locator("[data-setup-row=about]").evaluate((e) => e.scrollIntoView({ block: "start" }));
    }, { full: false });
    await frame("s6-ou-ownwords", "Something else, in your own words: the couch settles it, said before Start", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-slot=what]");
      await p.locator("[data-setup-typein=own-what] textarea").fill("Minutes the endurance challenge lasts");
      await tap(p, "[data-setup-typein=own-what] button");
      await p.locator("[data-setup-settle]").first().evaluate((e) => e.scrollIntoView({ block: "center" }));
    }, { full: false });
    await frame("s7-ou-rules", "More rules unfolded: each with its value, the details and Every rule under them", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-row=more]");
      await p.locator("[data-setup-row=more]").evaluate((e) => e.scrollIntoView({ block: "start" }));
    }, { full: false });
    await frame("s8-add", "Add another question: your own words first, then four kinds drawn as answers", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-add=question]");
      await p.locator("[data-gallery=addq]").waitFor({ timeout: 10000 });
    });
    await frame("s9-added", "Who goes home tapped: added with Undo, and it opens", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-add=question]");
      await tap(p, '[data-setup-kind="out"]');
      await p.locator("[data-gallery=question]").waitFor({ timeout: 10000 });
      await wait(p, 300);
    }, { full: false });
    await frame("s10-two", "Back: the setup's questions as a list of sentences, each with its kind's icon", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-add=question]");
      await tap(p, '[data-setup-kind="out"]');
      await p.locator("[data-gallery=question]").waitFor({ timeout: 10000 });
      await tap(p, backBtn);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
    }, { full: false });
    await frame("s11-undo", "Undo on the toast: the question taken back, the setup as it was", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-add=question]");
      await tap(p, '[data-setup-kind="out"]');
      await p.locator("[data-gallery=question]").waitFor({ timeout: 10000 });
      await undoToast(p);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
    }, { full: false });
    await frame("s12-own", "Your own (the last square): your question, how it's answered, who settles it before Start", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-own]");
      await p.locator("[data-gallery=ownq]").waitFor({ timeout: 10000 });
      await p.locator("[data-setup-own-text]").fill("Does someone cry?");
      await wait(p, 300);
    });
    await frame("s13-own-research", "Ask research instead: it settles through the show's own moment, said; the couch is one tap back", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-own]");
      await p.locator("[data-setup-own-text]").fill("Does someone find an idol?");
      await tap(p, "[data-settle-alt]");
      await p.locator("[data-setup-settle=own]").evaluate((e) => e.scrollIntoView({ block: "center" }));
    }, { full: false });
    await frame("s14-own-back", "Let the couch settle it instead: back to the couch's word, nothing else changed", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-own]");
      await p.locator("[data-setup-own-text]").fill("Does someone find an idol?");
      await tap(p, "[data-settle-alt]");
      await tap(p, "[data-settle-alt]");
      await p.locator("[data-setup-settle=own]").evaluate((e) => e.scrollIntoView({ block: "center" }));
    }, { full: false });
    await frame("s15-own-ou", "Answered with Over/under: a line and its unit, minutes stepping by 5", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-own]");
      await p.locator("[data-setup-own-text]").fill("How long does the endurance challenge last?");
      await tap(p, '[data-setup-seg=own-kind] [data-option="overUnder"]');
      await tap(p, '[data-setup-seg=own-unit] [data-option="minutes"]');
      await tap(p, '[data-setup-stepper=own-line] button[aria-label^="Lower"]');
    }, { full: false });
    await frame("s16-own-add", "Add a question › In your words: Next opens your own question, to add to this game", async () => {
      await setup(p, "overunder");
      await tap(p, "[data-setup-add=question]");
      await p.locator("[data-setup-own-q]").fill("Does someone cry?");
      await tap(p, "[data-setup-own-next]");
      await p.locator("[data-gallery=ownq]").waitFor({ timeout: 10000 });
    }, { full: false });
    await frame("s17-fantasy", "A fantasy league: its own numbers first, then how you get them, scoring, how you win, how long, pace; Make it…", () => setup(p, "fantasy"));
    await frame("s18-scoring", "Scoring: the show's points, then your own moments (the couch settles them)", async () => {
      await setup(p, "fantasy");
      await tap(p, "[data-setup-row=scoring]");
      await p.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
      const own = p.locator("[data-gallery-own-input]");
      if (await own.count()) {
        await own.fill("Cries on camera");
        await own.press("Enter");
        await p.locator("[data-gallery-own-moments]").evaluate((e) => e.scrollIntoView({ block: "center" }));
      }
    });
    await frame("s19-win", "How you win, a row on every setup", async () => {
      await setup(p, "fantasy");
      await tap(p, "[data-setup-row=compete]");
      await p.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
    });
    await frame("s20-makeit", "Make it… › Head to head: made with Undo, its part opened with it chosen", async () => {
      await setup(p, "fantasy");
      await tap(p, "[data-gallery-makeit]");
      await p.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
      await wait(p, 300);
    }, { full: false });
    await frame("s21-sheet", "A prediction sheet: its questions as sentences, each with its kind's icon, then who settles them", () => setup(p, "sheet", "questions"));
    await frame("s22-bank", "A betting pool: its bets in view, Add a bet", () => setup(p, "bank", "bets"));
    await frame("s23-keeps-1", "Back keeps every choice (1): the line set to 6.5 and Pace opened…", async () => {
      await setup(p, "overunder");
      await tap(p, '[data-setup-stepper=line] button[aria-label^="Raise"]');
      await tap(p, "[data-setup-row=pace]");
      await p.locator("[data-setup-row=pace]").evaluate((e) => e.scrollIntoView({ block: "center" }));
    }, { full: false });
    await frame("s23-keeps-2", "Back keeps every choice (2): …More rules › Bets, a level down…", async () => {
      await setup(p, "overunder");
      await tap(p, '[data-setup-stepper=line] button[aria-label^="Raise"]');
      await tap(p, "[data-setup-row=more]");
      await tap(p, "[data-setup-row=bets]");
      await p.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
    }, { full: false });
    await frame("s23-keeps-3", "Back keeps every choice (3): …and Back: still 6.5, the summary says so", async () => {
      await setup(p, "overunder");
      await tap(p, '[data-setup-stepper=line] button[aria-label^="Raise"]');
      await tap(p, "[data-setup-row=more]");
      await tap(p, "[data-setup-row=bets]");
      await p.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
      await tap(p, backBtn);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
    }, { full: false });
    // ---- Every kind of game ----
    await frame("e1-every", "Every kind of game: tiles by category, six each, search on top", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      await p.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
    });
    await frame("e2-open", "A category's All 13 opened in place", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      await tap(p, '[data-gallery-every-all="fantasy"]');
      await p.locator('[data-gallery-every-cat="fantasy"]').evaluate((e) => e.scrollIntoView({ block: "start" }));
      await wait(p, 300);
    }, { full: false });
    await frame("e3-find", "Found by a word: lives", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      await p.locator("[data-gallery-find]").fill("lives");
      await wait(p, 400);
    }, { full: false });
    await frame("e4-none", "Nothing by that name: say it instead", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      await p.locator("[data-gallery-find]").fill("crying contest");
      await wait(p, 400);
    }, { full: false });
    await frame("e5-coming", "A coming game tapped: dashed, and it says why", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      const coming = p.locator('[data-gallery-tile][data-state="coming"]').first();
      await coming.scrollIntoViewIfNeeded();
      await coming.click();
      await wait(p, 500);
    }, { full: false });
    // ---- Other shows ----
    if (S.bd13) await frame("o1-belowdeck", "Below Deck 13, no results yet: its own words and games", () => sheet(p, S.bd13));
    if (S.c42) await frame("o2-challenge", "The Challenge 42, all aired", () => sheet(p, S.c42));
    // ---- A sport ----
    const LEAGUE = opt("league", "football/nfl");
    if (LEAGUE && !has("no-sport")) {
      // ESPN's own data for the league (public, no key): the stand-in serves no league calendar, so a league's sheet can't open on it.
      await browser.close().catch(() => {});
      browser = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: W, height: H, motion: "off" });
      PAGE = browser.page;
      S.nfl = LEAGUE;
      await frame("b1-sport", "A sport (ESPN's NFL league): This week, examples from the next matchup", () => sheet(PAGE, S.nfl));
      await frame("b2-season", "A sport · The season", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, '[data-gallery-chip="season"]');
      });
      await frame("b4-own", "A sport · Your own: ESPN doesn't record it, so the couch settles it (b-own)", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, "[data-gallery-own]");
        await PAGE.locator("[data-gallery=ownq]").waitFor({ timeout: 10000 });
        await PAGE.locator("[data-setup-own-text]").fill("Does a fan run onto the field?");
        await wait(PAGE, 300);
      });
      await frame("b3-every", "A sport · Every kind of game", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, "[data-gallery-every]");
        await PAGE.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
      });
    }
  } finally {
    fs.writeFileSync(path.join(OUT, "overlaps.json"), JSON.stringify(OVERLAPS, null, 2));
    fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(INDEX, null, 2));
    if (browser) await browser.close().catch(() => {});
    if (espn) await espn.close().catch(() => {});
    if (!has("keep")) await galleryFixture.down(pool).catch((e) => console.log(`[fixture] down: ${e.message}`));
    await pool.end();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
