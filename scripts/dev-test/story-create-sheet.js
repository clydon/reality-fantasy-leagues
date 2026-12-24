// Dev-only test bank: Start a game's sheet (docs/PLAN-create-a-game.md step B1: the header, say it with examples, chips, squares with
// Your own last, Every kind of game as tiles) and its setup (step B2: frames s1–s23, b4: the sentence with slots, Add a question, Your
// own question, who settles it, More rules, the parts in order, Back keeping every choice) and its pictures and limits (step B3: frames
// p1–p30, one picture at the head of each part, steppers that stop at what this couch and cast allow) in each situation, for its screenshot story and its check. Real renders at a phone's
// size on a dev server reading a database with real seasons (rfl_castprops: Survivor 51 mid-season, Below Deck 13 with no results
// yet, The Challenge 42 all aired, and the stand-in sports seasons check-sports-couch.js leaves), as zt_nd_alex on gallery-fixture.js's
// couch. Each frame keeps <id>.jpg (the first view), <id>.full.jpg (the whole sheet when it scrolls) and <id>.txt (its words); OVERLAP
// lines and overlaps.json list words drawn over words (DESIGN-PROCESS.md); index.json each frame's measures. A frame it can't reach
// prints SKIP. Round 24's frames of today's app (the before) are in .ui-atlas/stories/create-a-game/before.
// B5b's frames (h1–h10 on Survivor 51, hb1–hb3 on the sport; --only='^h' --out=.ui-atlas/stories/create-explain/built): How it
// plays, from a square's mark, a held press and Every kind of game's tile; its ‹ ›, the read, a dashed game, and Set it up.
// B4's frames (c1–c18, --only='^c' --no-sport): the watch along's Make a game, in alex's watch along of Survivor 51's last aired
// episode at --at (23:00 by default), paused; the calls a frame makes are deleted after each (zt couch only).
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
const Tab = require("./league-tab");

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
  await p.locator("[data-start-row], [data-play-start], [data-start-a-game]").first().waitFor({ timeout: 90000 });
  const own = p.locator('[data-start-row="start"], [data-play-start]');
  // (A league's: Start a game, then Every kind of game.)
  if (!(await own.count()) && (await p.locator("[data-start-a-game]").count())) await Tab.start(p, { kind: "every" });
  else await ((await own.count()) ? own.first() : p.locator("[data-start-row], [data-play-start]").first()).click();
  await p.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
  await p.locator("[data-gallery-menu] [data-gallery-base] img").first().waitFor({ timeout: 15000 }).catch(() => {});
  await wait(p, 700);
}
const tap = async (p, sel) => {
  const el = p.locator(sel).first();
  // Centred, so a level's Start bar (B3: it's the level's foot now) never sits over what's tapped.
  await el.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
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
    // ---- B3, the pictures and the limits (docs/PLAN-create-a-game.md; docs/design-round/create-a-game-pictures.md; mock frames
    // d-fantasy, d-win*, d-draftway*, d-cap, d-scoring, d-bank, d-traitors, d-who-*, d-stages*, d-pool, d-qtwists). Shoot with
    // --only='^p' --out=.ui-atlas/stories/create-pictures/after. ----
    /** A game opened from the sheet: its square under a chip, else found in Every kind of game by its name. */
    const openGame = async (pp, id, name, season = S.s51) => {
      await sheet(pp, season);
      for (const chip of [null, "fantasy", "picks", "questions", "bets", "party"]) {
        if (chip) await tap(pp, `[data-gallery-chip="${chip}"]`);
        if (await pp.locator(`[data-gallery-menu] [data-gallery-base="${id}"]`).count()) {
          await tap(pp, `[data-gallery-menu] [data-gallery-base="${id}"]`);
          break;
        }
        if (chip === "party") {
          await tap(pp, "[data-gallery-every]");
          await pp.locator("[data-gallery-find]").fill(name);
          await wait(pp, 400);
          await tap(pp, `[data-gallery-tile="${id}"]`);
        }
      }
      await pp.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await wait(pp, 800);
    };
    /** A part's level: its row in view, else under More rules. */
    const level = async (pp, row) => {
      if (!(await pp.locator(`[data-setup-row="${row}"]`).count())) await tap(pp, "[data-setup-row=more]");
      await tap(pp, `[data-setup-row="${row}"]`);
      await pp.locator("[data-gallery=change]").waitFor({ timeout: 10000 });
      await wait(pp, 400);
    };
    /** A stepper tapped n times, stopping where it greys (a limit or the engine's most). */
    const step = async (pp, id, dir, n = 1) => {
      const b = pp.locator(`[data-setup-stepper="${id}"] button[aria-label^="${dir}"]`).first();
      for (let i = 0; i < n; i++) {
        if (await b.isDisabled()) break;
        await tap(pp, `[data-setup-stepper="${id}"] button[aria-label^="${dir}"]`);
      }
    };
    const choose = (pp, id) => tap(pp, `[data-gallery-choice="${id}"]`);
    const way = (pp, group, id) => tap(pp, `[data-setup-ways="${group}"] [data-option="${id}"]`);
    const seg = (pp, id, v) => tap(pp, `[data-setup-seg="${id}"] [data-option="${v}"]`);
    const into = (pp, sel, block = "center") => pp.locator(sel).first().evaluate((e, b) => e.scrollIntoView({ block: b }), block);
    await frame("p1-team", "A fantasy league: the team as faces, the bench dimmed behind a rule; On a team, Who scores, how many of them (d-fantasy)", () => openGame(p, "fantasy", "Fantasy league"));
    await frame("p2-team-all", "Everyone counts: every face lit, the bench and its rule gone, How many of them folds away", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await seg(p, "plays", "all");
    }, { full: false });
    await frame("p3-turns", "How you get them › Draft in turns: the snake drawn; the team fitted to the cast, said with Undo (d-draftway)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "play");
      await way(p, "draft", "snake");
      await wait(p, 300);
    }, { full: false });
    await frame("p4-turns-limit", "Back on the setup: On a team stops at what the cast allows, its + greyed, and says why", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "play");
      await way(p, "draft", "snake");
      await tap(p, backBtn);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
      await wait(p, 5200);
    }, { full: false });
    await frame("p5-turns-undo", "Undo on the toast: back to picking your own, the team as it was", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "play");
      await way(p, "draft", "snake");
      await undoToast(p);
      await wait(p, 300);
    }, { full: false });
    await frame("p6-bids", "Bids: one face, a bid of the budget; Everyone bids with under the ways (d-draftway-bids)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "play");
      await way(p, "draft", "auction");
      await into(p, "[data-setup-ways=draft]", "start");
    }, { full: false });
    await frame("p7-who-can-have", "Who you can have: one from each tribe, a slot for a pair, keepers, each its picture as it's turned on", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "play");
      await way(p, "draft", "snake");
      for (const id of ["spread", "slots", "keepers"]) await choose(p, id);
    });
    await frame("p8-win", "How you win: each way a small picture of how it ends; Race to a target chosen, its track below (d-win)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "compete");
      await choose(p, "race");
    });
    for (const [id, to, note] of [["p9-race-100", "100", "A race to 100: the track's ticks follow, past the finale, the most points then wins"], ["p10-race-25", "25", "A race to 25: a few weeks at a usual team's pace"]])
      await frame(id, note, async () => {
        await openGame(p, "fantasy", "Fantasy league");
        await level(p, "compete");
        await choose(p, "race");
        await seg(p, "to", to);
        await into(p, "[data-setup-win-part]");
      }, { full: false });
    await frame("p11-knock", "Knockouts every 3, half out: the couch down the season, one left, the rest faded (d-win-knock)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "compete");
      await choose(p, "knockouts");
      await step(p, "every", "Raise", 2);
      await seg(p, "out", "half");
      await into(p, "[data-setup-win-part]", "start");
    }, { full: false });
    if (S.c42)
      await frame("p11b-knock-season", "Knockouts over a whole season (The Challenge 42, all aired, at your own pace): the couch down the season, one left, the episodes after faded", async () => {
        await openGame(p, "fantasy", "Fantasy league", S.c42);
        await level(p, "compete");
        await choose(p, "knockouts");
        await into(p, "[data-setup-win-part]", "start");
      }, { full: false });
    for (const [id, n] of [["p12-h2h-2", "2"], ["p13-h2h-4", "4"]])
      await frame(id, `Head to head, a final of the top ${n}: its bracket (d-win-h2h)`, async () => {
        await openGame(p, "fantasy", "Fantasy league");
        await level(p, "compete");
        await choose(p, "matchups");
        await seg(p, "playoffs", n);
        await into(p, "[data-setup-win-part]", "start");
      }, { full: false });
    for (const [id, up, note] of [["p14-lives-2", 0, "Last one standing: 2 lives, 2 hearts, the tile above them too (d-win-standing)"], ["p15-lives-4", 2, "Lives to 4: two hearts pop in, the tile follows"], ["p16-lives-5", 3, "Lives to 5: the engine's most, its + greyed"]])
      await frame(id, note, async () => {
        await openGame(p, "lives", "Last one standing");
        await level(p, "compete");
        await step(p, "lives", "Raise", up);
        await into(p, "[data-setup-win-part]", "start");
      }, { full: false });
    await frame("p17-lives-more", "A wrong pick forgiven and a buyback for 5: a shield, a token and its cost", async () => {
      await openGame(p, "lives", "Last one standing");
      await level(p, "compete");
      await step(p, "mulligans", "Raise");
      await step(p, "buyback", "Raise");
      await step(p, "cost", "Raise", 5);
      await into(p, "[data-setup-win-part]", "start");
    }, { full: false });
    await frame("p18-lives-back", "Back keeps every choice: lives at 4, Back, How you win again: still 4", async () => {
      await openGame(p, "lives", "Last one standing");
      await level(p, "compete");
      await step(p, "lives", "Raise", 2);
      await tap(p, backBtn);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
      await level(p, "compete");
      await into(p, "[data-setup-win-part]", "start");
    }, { full: false });
    // Decision 34: the episodes a game has left limit it too (a season whose length is known: The Challenge 42).
    if (S.c42) {
      const oneEp = async () => {
        await openGame(p, "lives", "Last one standing", S.c42);
        await level(p, "compete");
        await step(p, "lives", "Raise", 2);
        await tap(p, backBtn);
        await p.locator("[data-gallery=base]").waitFor({ timeout: 10000 });
        await tap(p, "[data-setup-row=length]");
        await tap(p, '[data-gallery-option="length-next"]');
        await wait(p, 400);
      };
      await frame("p31-one-episode", "Decision 34: Last one standing at 4 lives, made one episode long: the lives fitted to 1, said with Undo", oneEp, { full: false });
      await frame("p32-lives-limit", "…and How you win: 1 life, its + greyed, \"The most: 1 episode left\"", async () => {
        await oneEp();
        await wait(p, 5200);
        await level(p, "compete");
        await into(p, "[data-setup-win-part]", "start");
      }, { full: false });
    }
    await frame("p19-coop", "Together on a prediction sheet: shared hearts over the couch (d-win-coop)", async () => {
      await openGame(p, "sheet", "Prediction sheet");
      await level(p, "compete");
      await choose(p, "coop");
      await into(p, "[data-setup-win-part]", "start");
    }, { full: false });
    await frame("p20-scoring", "Scoring: a captain wearing ×2; the finale lit ×2 on the season (d-scoring)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "scoring");
      await choose(p, "captain");
      await choose(p, "times");
    });
    await frame("p21-bank", "A betting pool: the big number, 100 / 500 / 1,000, A guess can take, At zero; Ways to bet in the page, a parlay and a ticket on (d-bank)", async () => {
      await openGame(p, "bank", "Betting pool");
      await choose(p, "parlay");
    });
    await frame("p22-traitors", "Secret Traitors: raised to 3, stopped there with why; masked, linked, named (d-traitors)", async () => {
      await openGame(p, "traitors", "Secret Traitors");
      await level(p, "twists");
      if (!(await p.locator('[data-trow="traitors"][data-on]').count())) await choose(p, "traitors");
      await step(p, "count", "Raise", 4);
      await into(p, '[data-trow="traitors"]', "start");
    }, { full: false });
    await frame("p23-traitors-mole", "One Traitor, named Mole: one mask, no link", async () => {
      await openGame(p, "traitors", "Secret Traitors");
      await level(p, "twists");
      if (!(await p.locator('[data-trow="traitors"][data-on]').count())) await choose(p, "traitors");
      await step(p, "count", "Lower", 4);
      const name = p.locator('[data-control="name"] input');
      await name.fill("Mole");
      await name.press("Enter");
      await into(p, '[data-trow="traitors"]', "start");
    }, { full: false });
    await frame("p24-teams", "Who's playing › In teams, raised to 4: one each, + greyed with why (d-who-teams)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "who");
      await way(p, "who", "teams");
      await step(p, "of", "Raise", 3);
    });
    await frame("p25-share", "Share a team: one team card with its people (d-who-share)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "who");
      await way(p, "who", "share");
      await step(p, "people", "Raise");
    }, { full: false });
    await frame("p26-also", "Also: computer players beside you, a head start for newcomers", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "who");
      await choose(p, "bot");
      await choose(p, "handicap");
      await into(p, '[data-trow="handicap"]');
    }, { full: false });
    await frame("p27-stages", "Over the season › A redraft on a shake-up: the strip, the ways, what starts a new draft (d-stages-shake)", async () => {
      await openGame(p, "fantasy", "Fantasy league");
      await level(p, "season");
      await way(p, "season", "shakeup");
    });
    await frame("p28-pool", "A survival pool: picks drawn as silhouettes, ticked for who stays (d-pool)", async () => {
      await openGame(p, "pool", "Survival pool");
    });
    await frame("p29-host", "A prediction sheet's twists: a rotating host and their questions as lines (d-qtwists)", async () => {
      await openGame(p, "sheet", "Prediction sheet");
      await level(p, "twists");
      await choose(p, "host");
    });
    await frame("p30-cap", "A salary cap: the cap as the big number, a team like this filling it (d-cap)", () => openGame(p, "cap", "Salary cap"));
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
    // ---- B5b: How it plays (decisions 46 to 49) ----
    const how = async (pp) => {
      await pp.locator("[data-how]").waitFor({ timeout: 15000 });
      await pp.locator("[data-how] img").first().waitFor({ timeout: 8000 }).catch(() => {});
      await wait(pp, 700);
    };
    const mark = async (pp, id) => {
      const m = pp.locator(`[data-gallery-base="${id}"] + [data-how-mark]`).first();
      await m.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
      await m.click();
      await how(pp);
    };
    const everyTile = async (pp, id) => {
      await sheet(pp, S.s51);
      await tap(pp, "[data-gallery-every]");
      await pp.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
      const t = pp.locator(`[data-gallery-tile="${id}"]`).first();
      await t.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await t.click();
      await how(pp);
    };
    await frame("h1-marks", "The sheet's squares: a mark in each one's corner (its 44 px area); the square's tap still sets it up", () => sheet(p, S.s51), { full: false });
    await frame("h2-fantasy", "A square's mark: How it plays over the sheet, the glance first (Fantasy league)", async () => {
      await sheet(p, S.s51);
      await mark(p, "fantasy");
    }, { full: false });
    await frame("h3-read", "A tap on a drawing scrolls to its part of the read: Each episode, in the engine's words", async () => {
      await sheet(p, S.s51);
      await mark(p, "fantasy");
      await p.locator('[data-how-beat="each"]').first().click();
      await wait(p, 900);
    }, { full: false });
    await frame("h4-next", "› steps to the chip's next game, the counter following (Survival pool)", async () => {
      await sheet(p, S.s51);
      await mark(p, "fantasy");
      await p.locator('[role="dialog"] [data-sheet-next]').last().click();
      await wait(p, 900);
    }, { full: false });
    await frame("h5-hold", "A press held on a square peeks too (an accelerator beside the mark)", async () => {
      await sheet(p, S.s51);
      const sq = p.locator('[data-gallery-base="overunder"]').first();
      await sq.evaluate((e) => e.scrollIntoView({ block: "center" }));
      // A finger held still: a pointer down, 700 ms, then up (React's own pointer events, as a phone sends them).
      await sq.dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 100, clientY: 100, bubbles: true });
      await wait(p, 700);
      await sq.dispatchEvent("pointerup", { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 100, clientY: 100, bubbles: true });
      await how(p);
    }, { full: false });
    await frame("h6-every", "Every kind of game: a tile's tap explains (Last one standing: like Survival pool, plus 2 lives)", () => everyTile(p, "lives"), { full: false });
    await frame("h7-outlast", "Outlast from Every kind of game: draft 3, then just watch", () => everyTile(p, "outlast"), { full: false });
    await frame("h8-traitors", "Secret Traitors: like Outlast, plus 2 secret Traitors", () => everyTile(p, "traitors"), { full: false });
    await frame("h9-coming", "A dashed game explains too, and says why in plain words (in place of a toast)", async () => {
      await sheet(p, S.s51);
      await tap(p, "[data-gallery-every]");
      const coming = p.locator('[data-gallery-tile][data-state="coming"]').first();
      await coming.scrollIntoViewIfNeeded();
      await coming.click();
      await how(p);
    }, { full: false });
    await frame("h10-setup", "Set it up: the popup closes and the game's setup opens, as the tile's tap did before", async () => {
      await everyTile(p, "lives");
      await p.locator("[data-how-setup]").click();
      await p.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await wait(p, 900);
    }, { full: false });
    // ---- Other shows ----
    if (S.bd13) await frame("o1-belowdeck", "Below Deck 13, no results yet: its own words and games", () => sheet(p, S.bd13));
    if (S.c42) await frame("o2-challenge", "The Challenge 42, all aired", () => sheet(p, S.c42));
    // ---- B4, the watch along's Make a game (mock frames c-menu, c-ou, c-own, c-card) ----
    // Survivor 51's last aired episode in alex's watch along, set to 23:00 and paused, then the game button in the chat bar. The calls
    // a frame makes are taken back after each (zt couch only).
    const s51 = fx.seasons.find((s) => s.id === S.s51);
    const EP = s51?.aired ?? 0;
    const AT = opt("at", "23:00");
    const dropCalls = () => pool.query("DELETE FROM show_calls WHERE season_id = $1 AND couch_id = $2", [S.s51, fx.couchId]).catch(() => {});
    const live = async (pp) => {
      await dropCalls();
      await pp.goto(`${BASE}/show/${S.s51}/tonight`, { waitUntil: "domcontentloaded" });
      await pp.evaluate(() => Object.keys(localStorage).filter((k) => /watch|clock/i.test(k)).forEach((k) => localStorage.removeItem(k)));
      await pp.goto(`${BASE}/show/${S.s51}/tonight?page=watch&ep=${EP}`, { waitUntil: "domcontentloaded" });
      await pp.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await pp.locator("[data-watch-along] [data-watch-start]").waitFor({ timeout: 60000 });
      const where = pp.locator('[data-start="set"], [data-start="pick"]').first();
      await where.click();
      await pp.locator("[data-watch-time]").first().waitFor({ timeout: 10000 });
      await pp.locator("[data-watch-time]").first().fill(AT);
      await pp.locator('[role="dialog"]:visible').last().getByRole("button", { name: "Set" }).click();
      await wait(pp, 800);
      await pp.keyboard.press("Escape");
      await wait(pp, 500);
      const pause = pp.locator('[data-watch-pause][aria-label^="Pause"]').first();
      if (await pause.count()) await pause.click();
      await wait(pp, 800);
      await pp.locator("[data-call-game]").first().click();
      await pp.locator("[data-call-squares]").waitFor({ timeout: 30000 });
      await pp.locator("[data-call-squares] img").first().waitFor({ timeout: 8000 }).catch(() => {});
      await wait(pp, 700);
    };
    const callChip = (pp, id) => tap(pp, `[data-call-menu] [data-gallery-chip="${id}"], [data-call-chip="${id}"]`);
    const callOwn = async (pp) => {
      const own = pp.locator('[data-call-squares] [data-gallery-own], [data-call-square="own"] button').first();
      await own.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
      await own.click();
      await pp.locator("[data-call-question]").waitFor({ timeout: 10000 });
      await wait(pp, 400);
    };
    const ownKind = (pp, id) => tap(pp, `[data-setup-seg="call-own-kind"] [data-option="${id}"], [data-call-own-kind="${id}"]`);
    const sheetBack = (pp) => tap(pp, '[role="dialog"] [data-sheet-back], [role="dialog"] button[aria-label^="Back"]');
    // Your own number, from the Over/under chip, worded and answered Over (c-own).
    const ownNumber = async (pp) => {
      await live(pp);
      await callChip(pp, "ou");
      await callOwn(pp);
      await pp.locator("[data-call-question]").fill("The endurance challenge lasts");
      if (!(await pp.locator('[data-setup-seg="call-own-kind"] [data-option="ou"][aria-checked="true"]').count())) await ownKind(pp, "ou");
      await tap(pp, '[data-call-answer^="Over"]');
    };
    const startIt = async (pp) => {
      await tap(pp, "[data-call-foot-setup] [data-gallery-start], [data-call-start]");
      // The stack folds a call that doesn't wait on you to its line (W2): its line opens the card.
      await pp.locator('[data-fold^="c:"]').first().waitFor({ timeout: 15000 });
      // A call you just made opens itself as its card, "Just now", for 8 s (decision 36); its line opens it after that.
      const self = await pp.locator("[data-show-call]:visible").first().waitFor({ timeout: 3000 }).then(() => true, () => false);
      console.log(`MADE-CARD ${self ? "opened itself" : "folded: opened from its line"}`);
      if (!self) await tap(pp, '[data-fold^="c:"] [data-fold-line]');
      await pp.locator("[data-show-call]:visible").first().waitFor({ timeout: 8000 });
      // The whole card above the split's seam, its foot (who settles it) in view.
      await pp.locator("[data-show-call]:visible").first().evaluate((e) => e.scrollIntoView({ block: "end" }));
      await wait(pp, 900);
    };
    if (S.s51 && EP) {
      await frame("c1-menu", "The watch along · Make a game as it opens: Ask the couch something, chips, For now's squares, Your own last (c-menu)", () => live(p));
      await frame("c2-ou", "The Over/under chip: the show's lines drawn as their line, Your own number last (c-ou)", async () => {
        await live(p);
        await callChip(p, "ou");
        await wait(p, 300);
      });
      await frame("c3-calls", "The Call it chip: three, All 13, Your own last", async () => {
        await live(p);
        await callChip(p, "calls");
      });
      await frame("c4-h2h", "The Head to head chip, Your own last", async () => {
        await live(p);
        if (!(await p.locator('[data-call-chip="h2h"], [data-gallery-chip="h2h"]').count())) return false;
        await callChip(p, "h2h");
      });
      await frame("c5-own-chip", "Today: Your own is the fifth chip, off screen at 390 (scrolled to it)", async () => {
        await live(p);
        if (!(await p.locator('[data-call-chip="own"]').count())) return false;
        await p.locator('[data-call-chip="own"]').evaluate((e) => e.scrollIntoView({ inline: "center" }));
        await wait(p, 300);
      }, { full: false });
      await frame("c6-own", "Your own question from For now: the question, answered with, your answer, who settles it", async () => {
        await live(p);
        await callOwn(p);
      });
      await frame("c7-own-ou", "Your own number: the endurance challenge, over or under 45.5 minutes, your answer Over, who settles it, the summary over Start (c-own)", () => ownNumber(p));
      await frame("c8-card", "Started: the call as everyone sees it on the watch along, Undo in its toast (c-card)", async () => {
        await ownNumber(p);
        await startIt(p);
      }, { full: false });
      await frame("c9-undo", "Undo: the call is taken back and its setup opens again as it was (the journey's path 6)", async () => {
        await ownNumber(p);
        await startIt(p);
        await tap(p, '[data-toast] button:has-text("Undo")');
        await p.locator("[data-call-question]").waitFor({ timeout: 10000 });
        await wait(p, 600);
      });
      await frame("c10-say", "Ask the couch something: an example tapped fills the field, Make it", async () => {
        await live(p);
        if (!(await p.locator("[data-call-menu] [data-gallery-try]").count())) return false;
        await tap(p, "[data-call-menu] [data-gallery-try] >> nth=0");
      }, { full: false });
      await frame("c11-said", "Make it: the words read plainly into your own question, an over/under on 45.5 minutes", async () => {
        await live(p);
        if (!(await p.locator("[data-call-menu] [data-gallery-try]").count())) return false;
        await tap(p, "[data-call-menu] [data-gallery-try] >> nth=0");
        await tap(p, "[data-gallery-say-go]");
        await p.locator("[data-call-question]").waitFor({ timeout: 10000 });
      });
      await frame("c12-stepped", "Your own number stepped + twice, by 5 minutes: 55.5", async () => {
        await ownNumber(p);
        await tap(p, '[data-setup-stepper="call-own-line"] button[aria-label^="Raise"]');
        await tap(p, '[data-setup-stepper="call-own-line"] button[aria-label^="Raise"]');
      }, { full: false });
      await frame("c13-back", "Back: the Over/under chip kept, its Your own number square now says 55.5 min", async () => {
        await ownNumber(p);
        await tap(p, '[data-setup-stepper="call-own-line"] button[aria-label^="Raise"]');
        await tap(p, '[data-setup-stepper="call-own-line"] button[aria-label^="Raise"]');
        await sheetBack(p);
        await p.locator('[data-call-menu="ou"]').waitFor({ timeout: 10000 });
      }, { full: false });
      await frame("c14-unmark", "A mis-tap: Over tapped again comes off (a double tap undoes)", async () => {
        await ownNumber(p);
        await tap(p, '[data-call-answer^="Over"]');
      }, { full: false });
      await frame("c15-calls-own", "Call it's Your own: answered with the castaways", async () => {
        await live(p);
        await callChip(p, "calls");
        await callOwn(p);
        await p.locator("[data-call-question]").fill("Who cries first");
      });
      await frame("c16-line", "A show's line: votes against whoever's voted out, its line as a stepper, who settles it", async () => {
        await live(p);
        await callChip(p, "ou");
        await tap(p, "[data-call-squares] [data-call-square] >> nth=0 >> button");
        await p.locator("[data-call-setup]").waitFor({ timeout: 10000 });
      });
      await frame("c17-h2h", "A head to head: the two picked, your answer, who settles it", async () => {
        await live(p);
        if (!(await p.locator('[data-gallery-chip="h2h"], [data-call-chip="h2h"]').count())) return false;
        await callChip(p, "h2h");
        await tap(p, "[data-call-squares] [data-call-square] >> nth=0 >> button");
        await tap(p, "[data-call-pick] >> nth=0");
        await tap(p, "[data-call-pick] >> nth=1");
      });
      await frame("c18-more", "More rules opened: computer players, someone to beat", async () => {
        await live(p);
        await callOwn(p);
        await tap(p, '[data-setup-row="call-more"]');
        await tap(p, '[data-setup-stepper="call-bots"] button[aria-label^="Raise"]');
      });
      await dropCalls();
    }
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
      // ---- B5's before (--only='^bb' --out=.ui-atlas/stories/create-sports/before): today's two doors on a matchup. One-off: they
      // SKIP once B5 replaces the doors (kept as the record of how the before was shot). ----
      const gamePage = async (pp) => {
        await pp.goto(`${BASE}/league/${S.nfl}/week`, { waitUntil: "domcontentloaded" });
        await pp.locator("[data-game-card]").first().waitFor({ timeout: 60000 });
        await wait(pp, 800);
      };
      // A game still to come's sheet: the last card on the week whose sheet has a door to make a game on it.
      // This week first, then the next (a Monday has only its night game left, often already on).
      const comingSheet = async (pp, door = "[data-make-door], [data-start-door]") => {
        await gamePage(pp);
        for (let week = 0; week < 2; week++) {
          if (week) {
            const next = pp.locator('[data-step][aria-pressed="true"] + [data-step]');
            if (!(await next.count())) return false;
            await next.evaluate((e) => e.click());
            await wait(pp, 2500);
          }
          const n = await pp.locator("[data-game-card]").count();
          for (let i = n - 1; i >= Math.max(0, n - 4); i--) {
            await pp.locator("[data-game-card] [data-card-open]").nth(i).evaluate((e) => e.click());
            const ok = await pp.locator(`[data-game-sheet] :is(${door})`).first().waitFor({ timeout: 6000 }).then(() => true, () => false);
            if (ok) return true;
            await pp.keyboard.press("Escape");
            await wait(pp, 400);
          }
        }
        return false;
      };
      await frame("bb1-games", "Today: the league's Games tab (tiles by length, Make a game a tile, Every kind of game at the end)", async () => {
        await PAGE.goto(`${BASE}/league/${S.nfl}/games`, { waitUntil: "domcontentloaded" });
        await PAGE.locator("[data-start-a-game]").waitFor({ timeout: 60000 });
        await wait(PAGE, 1200);
      });
      await frame("bb2-gamesheet", "Today: a game's sheet: Make a game on this one, and Start a game on · This game (two names for one act)", async () => {
        if (!(await comingSheet(PAGE, "[data-make-door]"))) return false;
        await PAGE.locator("[data-start-on]").evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
      });
      await frame("bb3-make", "Today: Make a game on this one: its own sheet, round 20's squares", async () => {
        if (!(await comingSheet(PAGE, "[data-make-door]"))) return false;
        await tap(PAGE, "[data-make-door]");
        await PAGE.locator("[data-make-square]").first().waitFor({ timeout: 20000 });
      });
      await frame("bb4-make-player", "Today: a player's over/under in Make a game: its setup", async () => {
        if (!(await comingSheet(PAGE, "[data-make-door]"))) return false;
        await tap(PAGE, "[data-make-door]");
        await PAGE.locator("[data-make-square]").first().waitFor({ timeout: 20000 });
        await tap(PAGE, '[data-make-chip="ou"]');
        const sq = PAGE.locator('[data-make-square^="ou-"]:not([data-make-square="ou-score"]) > button').first();
        if (!(await sq.count())) return false;
        await sq.click();
        await PAGE.locator('[data-make-view="setup"]').waitFor({ timeout: 10000 });
      });
      await frame("bb5-thisgame", "Today: Start a game on · This game: the sheet on the team's games", async () => {
        if (!(await comingSheet(PAGE, "[data-make-door]"))) return false;
        await tap(PAGE, '[data-open-row="start-game"]');
        await PAGE.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
        await wait(PAGE, 900);
      });
      await frame("bb6-points", "Today: a season league's scoring (Season points)", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, '[data-gallery-chip="season"]');
        await tap(PAGE, '[data-gallery-base="sp-points"]');
        await PAGE.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      });
      await frame("bb7-points-row", "Today: Season points' Scoring row opened", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, '[data-gallery-chip="season"]');
        await tap(PAGE, '[data-gallery-base="sp-points"]');
        await PAGE.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
        await tap(PAGE, '[data-gallery-row="scoring"]');
        await wait(PAGE, 600);
      });
      await frame("bb8-pickem", "Today: Pick'em on the league (every game, week by week)", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, '[data-gallery-chip="season"]');
        await tap(PAGE, '[data-gallery-base="sp-pickem"]');
        await PAGE.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      });
      // ---- B5's after (--only='^b5' --out=.ui-atlas/stories/create-sports/after; mock frames b-menu, b-player, e-stats, e-cats,
      // e-week): one Start a game on a matchup, its This game squares and their setups, a sport's own scoring. ----
      const leagueSheet = async (pp, league = S.nfl) => {
        await pp.goto(`${BASE}/league/${league}/games`, { waitUntil: "domcontentloaded" });
        await Tab.ready(pp);
        await Tab.start(pp, { kind: "every" });
        await pp.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
        await pp.locator('[data-gallery-base="make-ou-lead"]').first().waitFor({ timeout: 30000 }).catch(() => {});
        await wait(pp, 1200);
      };
      const square = async (pp, id) => {
        await tap(pp, `[data-gallery-base="${id}"]`);
        await pp.locator("[data-gallery=make] [data-make-setup]").waitFor({ timeout: 20000 });
        await wait(pp, 1500);
      };
      await frame("b5-menu", "The league's Start a game: This game first, the matchup's row, its squares drawn as their answer, Your own last (b-menu)", () => leagueSheet(PAGE));
      // B5b on a sport: This game's squares explained from makeSpec and the engine's rules; Squares says where Set it up goes.
      const howOn = async (id) => {
        await leagueSheet(PAGE);
        const m = PAGE.locator(`[data-gallery-base="${id}"] + [data-how-mark]`).first();
        await m.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
        await m.click();
        await PAGE.locator("[data-how]").waitFor({ timeout: 15000 });
        await wait(PAGE, 900);
      };
      await frame("hb1-player", "Sport · This game's Player over/under explained: call it before kickoff, the box score settles it", () => howOn("make-ou-lead"), { full: false });
      await frame("hb2-squares", "Sport · Squares: Set it up says it opens on the home team's games", () => howOn("sp-squares"), { full: false });
      await frame("hb3-season", "Sport · a season's game from Every kind of game: the roster's faces, no stat line", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, "[data-gallery-every]");
        await PAGE.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
        const t = PAGE.locator('[data-gallery-tile="sp-league"]').first();
        await t.evaluate((e) => e.scrollIntoView({ block: "center" }));
        await t.click();
        await PAGE.locator("[data-how]").waitFor({ timeout: 15000 });
        await wait(PAGE, 900);
      }, { full: false });
      await frame("b5-matchups", "The matchup's ▾: the week's games still to come, in place", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, "[data-gallery-matchup]");
      });
      await frame("b5-door", "A game's sheet: one Start a game on this one (Make a game on this one and Start a game on · This game, merged)", async () => {
        if (!(await comingSheet(PAGE, "[data-start-door]"))) return false;
      });
      await frame("b5-door-sheet", "The game's door opens the same sheet, on This game with this matchup", async () => {
        if (!(await comingSheet(PAGE, "[data-start-door]"))) return false;
        await tap(PAGE, "[data-start-door]");
        await PAGE.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
        await PAGE.locator('[data-gallery-base^="make-"]').first().waitFor({ timeout: 30000 }).catch(() => {});
        await wait(PAGE, 1200);
      });
      await frame("b5-player", "A player's line (b-player): the sentence, the player, the stat, the line beside his last five by opponent, When, the box score settles it", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-lead");
      });
      await frame("b5-player-step", "The line + three times (yards step 5): the bars and \"N of 5 went over\" follow", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-lead");
        for (let i = 0; i < 3; i++) await tap(PAGE, '[data-setup-stepper="make-line"] button[aria-label^="Raise"]');
      });
      await frame("b5-player-stat", "The stat changed in place: rushing yards, the line drawn again from his average", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-lead");
        await tap(PAGE, '[data-gallery-row="make-stat"], [data-setup-row="make-stat"]');
        await tap(PAGE, '[data-setup-pick="make-stat"] [data-option="RYDS"]');
        await wait(PAGE, 1200);
      });
      await frame("b5-player-pick", "Change ›: every player of both teams, SportPick's faces and numbers", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-lead");
        await tap(PAGE, "[data-make-who]");
        await PAGE.locator("[data-make-players]").waitFor({ timeout: 10000 });
        await wait(PAGE, 1200);
      });
      await frame("b5-total", "Total points: the line, ESPN's line under it, When", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-score");
      });
      await frame("b5-pickem", "Pick'em: who wins, the two sides, When", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-winner");
      });
      await frame("b5-pool", "A touchdown pool: what counts, players each, in private or in turns, When", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-pool");
      });
      await frame("b5-player-back", "Back keeps every choice: the line stepped, the player list opened, Back: the line as you left it", async () => {
        await leagueSheet(PAGE);
        await square(PAGE, "make-ou-lead");
        for (let i = 0; i < 2; i++) await tap(PAGE, '[data-setup-stepper="make-line"] button[aria-label^="Raise"]');
        await tap(PAGE, "[data-make-who]");
        await PAGE.locator("[data-make-players]").waitFor({ timeout: 10000 });
        await tap(PAGE, '[role="dialog"] button[aria-label^="Back"]');
        await PAGE.locator("[data-gallery=make]").waitFor({ timeout: 10000 });
        await wait(PAGE, 800);
      });
      const seasonGame = async (pp, base, league = S.nfl, chip = "season") => {
        await leagueSheet(pp, league);
        await tap(pp, `[data-gallery-chip="${chip}"]`);
        await tap(pp, `[data-gallery-base="${base}"]`);
        await pp.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
        await wait(pp, 900);
      };
      await frame("b5-stats", "Season points (e-stats): points for each stat in view, Half PPR, each stat with − and +, Another stat; How you win, Lineups lock", () => seasonGame(PAGE, "sp-points"));
      await frame("b5-stats-ppr", "A preset to one stat changed: PPR, then a passing TD + one (to 5): the summary says it", async () => {
        await seasonGame(PAGE, "sp-points");
        await tap(PAGE, '[data-setup-seg="stats-preset"] [data-option="ppr"]');
        await tap(PAGE, '[data-setup-stepper="stat-PTD"] button[aria-label^="More"]');
      });
      await frame("b5-stats-another", "Another stat, a mis-tap: added with Undo", async () => {
        await seasonGame(PAGE, "sp-points");
        await tap(PAGE, '[data-setup-row="stats-another"]');
        await tap(PAGE, '[data-setup-pick="stats-another"] [data-option] >> nth=0');
        await wait(PAGE, 300);
      }, { full: false });
      await frame("b5-stats-undo", "Undo: the stat's gone again, the rest as set", async () => {
        await seasonGame(PAGE, "sp-points");
        await tap(PAGE, '[data-setup-row="stats-another"]');
        await tap(PAGE, '[data-setup-pick="stats-another"] [data-option] >> nth=0');
        await undoToast(PAGE);
      });
      await frame("b5-lock", "Lineups lock opened: each game's start, or the week's first", async () => {
        await seasonGame(PAGE, "sp-points");
        await tap(PAGE, '[data-setup-row="lock"]');
      });
      await frame("b5-week", "This week's pick'em (e-week): its games, how picks score (against the spread dashed: coming), picks lock", () => seasonGame(PAGE, "sp-pickem", S.nfl, "week"));
      await frame("b5-week-conf", "Confidence chosen: rank them N to 1", async () => {
        await seasonGame(PAGE, "sp-pickem", S.nfl, "week");
        await tap(PAGE, '[data-setup-pick="week-score"] [data-option="conf"]');
      });
      await frame("b5-cats", "Head-to-head categories on the NBA (e-cats): the stat columns as chips, How you win, Lineups lock", async () => {
        await seasonGame(PAGE, "sp-cats", "basketball/nba");
      });
      await frame("b5-season", "The season chip: the matchup team's Every game and its wins first (decision 42), then the league's season games", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, '[data-gallery-chip="season"]');
        await PAGE.locator('[data-gallery-base="team-every"], [data-gallery-base="team-call"]').first().waitFor({ timeout: 20000 }).catch(() => {});
        await wait(PAGE, 800);
      });
      await frame("b5-season-call", "Their wins: the season call, where they finish", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, '[data-gallery-chip="season"]');
        await tap(PAGE, '[data-gallery-base="team-call"]');
        await PAGE.locator("[data-season-sheet]").waitFor({ timeout: 10000 });
        await wait(PAGE, 600);
      }, { full: false });
      await frame("b5-own", "Your own on This game (b-own): about this one game, on the matchup's team's games; ESPN doesn't record it, so the couch settles it", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, "[data-gallery-own]");
        await PAGE.locator("[data-gallery=ownq]").waitFor({ timeout: 90000 });
        await PAGE.locator("[data-setup-own-text]").fill("Does a fan run onto the field?");
        await wait(PAGE, 300);
      });
      await frame("b5-every", "Every kind of game, a sport's (b-every): the one, a tap in from the sheet", async () => {
        await leagueSheet(PAGE);
        await tap(PAGE, "[data-gallery-every]");
        await PAGE.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
      });
      await frame("bb9-cats", "Today: Head-to-head categories (the stat columns)", async () => {
        await sheet(PAGE, S.nfl);
        await tap(PAGE, "[data-gallery-every]");
        await PAGE.locator("[data-gallery=every]").waitFor({ timeout: 10000 });
        await tap(PAGE, '[data-gallery-base="sp-cats"]');
        await PAGE.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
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
