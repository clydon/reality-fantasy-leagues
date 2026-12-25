// Dev-only: every view a game appears in, at phone size, for a witness world at a lifecycle state (game-types-world.js), so the
// game-type plan's lanes (docs/PLAN-game-types.md) judge each module on every view, the small glance views as weighted as the page:
//   home      Home's first view (the plate and the strip)        games     Home's Games sheet (each game's row)
//   bell      the bell's lines                                    tonight   the show's Tonight (its games' cards), first view and down
//   open-W1   Tonight's Lineup League card opened (the expander)  page-W1.. each witness's game page (W1 lineup, W2 pool, W3 Outlast)
//   board     Tonight's game cards closed, scrolled to (a watcher's: the couch's games)
//   wa        the watch along's overview                          door-W1.. its door for each witness (the game's card)
//   where, gifs, chat, wastart   the couch on Tonight, its GIFs, its chat, and the next episode's start (couch-night.js up first)
//   waivers-W1.. the witness's waivers page (first view and -whole)
//   claim-W1.. the waivers page's first claim sheet opened (its swap or slot: who's free, holders' faces, the taken greyed at its foot)
//   chip-W1.. the overview with that witness's chip opened (its row: the fact, your people), before its door
//   score     Score it opened on the night's last stage (who went home): the cast's faces to tap (nothing is saved)
//   pages     every game's page and all its tabs in one browser, each tab's words in pages.json (--ws=W19,W5 --tabs=standings; the quick way)
//   cards     every game's card on the Games tab, closed and opened, a frame each (closed-W1.png, open-W1.png) and their words in
//             cards.json (--ws=W19,W5; the quick way); cards-top.png is the tab's first view (lane 7 part 16)
//   taps      something on a page tapped, the whole page after (--tap="W1@standings@[data-scrub] button:first-child*3;W1@?ep=3@")
//   each      every game's row and door on one watch along, a frame each and their words in each.json (--ws=W19,W5; the quick way)
//   pair-W1.. the door with its first differing pair opened (a lineup game's moments; lane 7 part 10)
//   cast-W1   the person's sheet from W1's (or W4's) first lineup row, scrolled to the game's split (For, No points, Against)
//   tabs-W1.. every tab of the witness's game page, a whole-page frame each (tabs-W1-standings.png ...)
//   reveal    the reveal (when one is waiting: --held), its first game slides
//   beats     every beat of that reveal, a frame each (beats-1.png ...): the game slides, a season's winners and your season
//   ends      only its end slides, a frame a game (end-lineup-league.png ...) and your season; --film=W1 a game's slide as it plays
//   life-W1.. the game page's lifecycle card (lane 1 part 5) scrolled to the top: before the start, the finale, the end card; at the
//             end each of its cards swiped in (life-W1-1.png, -2, -3), and the page's Standings ("Who's in" before the start)
// Each frame: <out>/<label>/<state>-<who>/<view>.png (the first phone view) and <view>-whole.png for the long ones, plus shots.json
// (each frame's words in the first view, any words over words, and `cut`: where the world has `names`, which of them are cut short in any
// of the view's frames, check-names-fit.js). The draft state's views are draft-fixture's couch (zt_dr_).
//
//   node scripts/dev-test/game-types-shots.js --label=before|after [--who=alex,casey,sam] [--views=home,games,...] [--beats=14]
//        [--world=.ui-atlas/game-types/world.json] [--out=.ui-atlas/stories/game-types] [--width=390] [--height=844] [--motion=reduce] [--scored]
//        [--groups="lives=W17,W7,W16;wins=W4,W15,W14"]
// --groups (lane 7 part 13): each group of witnesses alone on the couch's screens (game-types-world.js `only`), its views shot as
//   <view>-<group>.png (home-lives.png): Home's plate names three games at most. Every game is put back at the end.
// --scored: the watch along's episode under way, its real moments before 14:00 scored through Score it (scoreTonight; --real worlds).
//
// Needs game-types-world.js up and the app at BASE (the lane's: BASE=http://localhost:3027). Reads only: it taps open a sheet, a card
// or a door and never makes a move. zt people only; the frames are private (.ui-atlas is ignored), never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, api, BASE, tapStage } = require("./browser");
const { cutIn, offLine, overlapsDown, overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
const LABEL = arg("label", "now");
const WHO = arg("who", "alex,casey,sam").split(",");
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const OUT = arg("out", path.join(".ui-atlas", "stories", "game-types"));
const ALL = ["home", "games", "bell", "tonight", "board", "open-W1", "page-W1", "page-W2", "page-W3", "wa", "door-W1", "door-W2", "door-W3", "reveal"];
const VIEWS = arg("views", ALL.join(",")).split(",");
const NAMES = { W1: "Lineup League", W2: "Pool Party", W3: "Couch Cup", W4: "Rivals", W5: "Best Ball Bash", W14: "Race to", W14b: "Secret Roles", W15: "Weeks Won", W17: "Guillotine", W18: "The Market", W20: "Tribe Lineup", W17r: "Cut & Redraft", W17r1: "Cut & Redraft · Guillotine", W17r2: "Cut & Redraft · New draft", W6: "Pick Two", W7: "Nine Lives", W16: "Together", W8: "Called It", W9: "Long Game", W10: "Weekly Calls", W11: "Bingo Night", W12: "Bank Night", W13: "Sure Thing", W19: "Weekly Goals", W21: "Duel Picks", W22: "One From Each", W23: "Over or Under", W24: "Quiz Night" };
/** Every witness a world can hold (a view of one the world hasn't made says "none"). */
const WS = Object.keys(NAMES);

const settle = (p, ms = 1200) => p.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {}).then(() => p.waitForTimeout(ms));
const draft = WORLD.state === "draft" && WORLD.draft;
const seasonId = draft ? WORLD.draft.seasonId : WORLD.seasonId;
const show = `/show/${seasonId}`;
const league = (w) => (draft ? { W1: WORLD.draft.leagues.lineup, W3: WORLD.draft.leagues.outlast }[w] : WORLD.leagues[w]);

/** Waits until an open sheet has nothing loading (no aria-busy or pulsing skeleton), at most 10 s. */
const loaded = (p) =>
  p
    .waitForFunction(() => !document.querySelector("[role=dialog] [aria-busy=true], [role=dialog] [aria-busy=''], [role=dialog] .animate-pulse"), null, { timeout: 10000 })
    .catch(() => {})
    .then(() => p.waitForTimeout(400));

async function goto(p, url) {
  await p.goto(BASE + url, { waitUntil: "load" });
  await p.locator("main, [data-game-page], [data-top-start]").first().waitFor({ timeout: 8000 }).catch(() => {});
  await settle(p, 1500);
}

/** The words in the first phone view. */
const firstView = (p) =>
  p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest("[aria-hidden=true],.sr-only")) continue;
      if (el.checkVisibility && !el.checkVisibility()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight) out.push(t);
    }
    return out.join(" · ");
  });


// The watch along opens on an episode that has aired: the next one (results are through WORLD.through) is put on air an hour ago
// for the watch along's views and put back after (as the walker's route l does), and the person is back in at 14:00 of it.
const EP = WORLD.through + 1;
let schedule = null;
async function aired(on) {
  const { Pool } = require("pg");
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    if (!schedule) schedule = (await pool.query("SELECT premiere_date::text AS d, air_time::text AS t FROM show_seasons WHERE id = $1", [seasonId])).rows[0];
    if (!on) await pool.query("UPDATE show_seasons SET premiere_date = $2::date, air_time = $3::time WHERE id = $1", [seasonId, schedule.d, schedule.t]);
    else
      await pool.query(
        "UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '60 minutes')::date - $2::int, air_time = ((now() AT TIME ZONE air_tz) - interval '60 minutes')::time WHERE id = $1",
        [seasonId, 7 * (EP - 1)]
      );
  } finally {
    await pool.end();
  }
}
/** `--scored` (lane 7 part 10): the episode's real moments before your clock's 14:00 scored through Score it as this person (each
 *  of --who who plays: a result is yours once you've scored or agreed with it), so the watch along shows a night under way (who
 *  scored and why, the bench, a face's split). From the `--real` snapshot (.ui-atlas/tonight-round/real-seasons.json): journeys,
 *  advantages learned of and found, a reward and who joined it, the immunity a tribe or one person won, who sat out; never a vote,
 *  so nobody goes home early. */
const SCORED = args.includes("--scored");
const scoredBy = new Set();
async function scoreTonight(who) {
  if (!SCORED || scoredBy.has(who) || who === WORLD.people?.watcher) return;
  scoredBy.add(who);
  const snap = path.join(".ui-atlas", "tonight-round", "real-seasons.json");
  if (!fs.existsSync(snap)) throw new Error(`--scored needs ${snap} (tonight-round-world.js snapshot)`);
  const real = JSON.parse(fs.readFileSync(snap, "utf8")).s51.decisions.filter((d) => d.e === EP && d.k === "event");
  const me = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345" });
  const url = `/api/seasons/${seasonId}/watch/${EP}`;
  const sit = (await me.call("GET", `${url}/score-it?couch=${WORLD.couchId}`)).body;
  const who_ = (t) => real.filter((d) => d.t === t).map((d) => d.n);
  const MIN = 60_000;
  const groupOf = (n) => sit?.cast?.find((c) => c.name === n)?.group ?? null;
  const posts = [
    { entry: "journeysWent", people: who_("wentOnJourney"), at: 3 * MIN },
    { entry: "learnedOfAdvantage", people: who_("learnedOfAdvantage"), at: 4 * MIN },
    { entry: "advantagesGot", people: who_("idolFound"), at: 6 * MIN },
    { entry: "rewardChallenge", moment: "rewardChallengeWon", people: who_("rewardWin").slice(0, 1), at: 5 * MIN },
    { entry: "chosenForReward", people: who_("chosenForReward"), at: 5 * MIN + 30_000 },
    { entry: "immunityChallengeGroup", group: groupOf(who_("tribeImmunity")[0]), at: 10 * MIN },
    { entry: "immunityChallenge", moment: "immunityChallengeWon", people: who_("individualImmunity").slice(0, 1), at: 11 * MIN },
    { entry: "satOut", moment: "satOut", people: who_("satOut"), at: 10 * MIN + 30_000 },
  ].filter((x) => (x.people ? x.people.length : x.group));
  for (const body of posts) {
    const r = await me.call("POST", `${url}/results?couch=${WORLD.couchId}`, { ...body, mode: "stream" });
    if (r.status !== 200) console.warn(`[game-types-shots] --scored ${who} ${body.entry}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  }
}

let current = null;
async function watchIn(p, extra = "") {
  if (EP > 13) return "none";
  if (!schedule) await aired(true);
  if (current) await scoreTonight(current);
  if (!p.url().startsWith(BASE)) await goto(p, show);
  await p.evaluate(({ k, at }) => localStorage.setItem(k, JSON.stringify({ at, mode: "stream", savedAt: Date.now() - 60_000 })), { k: `gys-watch:${seasonId}:${EP}`, at: 14 * 60_000 });
  await goto(p, `${show}/tonight?page=watch&ep=${EP}${extra}`);
  const start = p.locator("[data-start=pick] button[type=submit], [data-start=carry]").first();
  if (await tap(start)) {
    await p.request.delete(`${BASE}/api/seasons/${seasonId}/lock-in`, { data: { episode: EP } }).catch(() => {});
  }
  await settle(p, 6000);
}

/** An open sheet whole: the phone grown to the sheet's scroll height for one frame, then back to its size. */
async function sheetWhole(p, file) {
  const extra = await p.evaluate(() => {
    // The open sheet's own scroller (the first [role=dialog] can be another, closed one): the page's tallest inner scroller.
    let most = 0;
    for (const el of document.querySelectorAll("body *")) {
      const y = getComputedStyle(el).overflowY;
      if ((y === "auto" || y === "scroll") && el.scrollHeight > el.clientHeight + 4) most = Math.max(most, el.scrollHeight - el.clientHeight);
    }
    return most;
  });
  if (!extra) return p.screenshot({ path: file });
  await p.setViewportSize({ width: W, height: H + extra + 40 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: file });
  await p.setViewportSize({ width: W, height: H });
  await p.waitForTimeout(300);
}

/** A tap that gives up quickly (a disabled or missing control costs seconds, not Playwright's half minute); false when not taken. */
async function tap(loc) {
  if (!(await loc.count())) return false;
  return loc.click({ timeout: 4000 }).then(() => true, () => false);
}

/** The show's Tonight, once it's known (its frame paints first, held). */
async function tonightIn(p) {
  await goto(p, show);
  await p.waitForFunction(() => document.querySelector("[data-season-strip]"), null, { timeout: 30000 }).catch(() => {});
  await settle(p, 1500);
}

/** Each view: how to get there from a fresh page; `whole` also shoots the page scrolled through. */
const STEPS = {
  home: { whole: true, go: (p) => goto(p, "/home") },
  // Shot once its rows have loaded (lane 5's end: a frame caught the sheet as skeletons).
  // `sheet`: games-whole.png is the sheet's list scrolled through (the phone grown to its height: a sheet scrolls inside itself).
  // At the archived state the Archive group is opened, so its rows' end lines show (lane 7 part 6).
  games: {
    sheet: true,
    go: async (p) => {
      // (Home's Games button opens a page of its own since 2026-12-23; the whole sheet is ?page=break's.)
      await goto(p, "/home?page=break");
      if (!(await p.locator("[role=dialog]").last().waitFor({ timeout: 15000 }).then(() => true, () => false))) return "none";
      await settle(p, 1500);
      await loaded(p);
      if (WORLD.state === "archived" && (await tap(p.locator("[data-your-archive]").first()))) await settle(p, 800);
    },
  },
  bell: { sheet: true, go: async (p) => (await goto(p, "/home"), (await tap(p.locator("[data-bell]").first())) ? p.waitForSelector("[data-note], [data-notes-empty]", { timeout: 10000 }).catch(() => {}).then(() => settle(p, 1200)) : "none") },
  tonight: { whole: true, go: (p) => tonightIn(p) },
  // The couch on Tonight (lane 7 part 20; couch-night.js up first): who's seen what, everyone's GIFs, and the show's chat.
  where: { sheet: true, go: async (p) => (await tonightIn(p), (await tap(p.locator("button[data-a2-couch]").first())) ? settle(p, 1500) : "none") },
  gifs: { sheet: true, go: async (p) => (await tonightIn(p), (await tap(p.locator("[data-gif-strip] button").last())) ? settle(p, 1500) : "none") },
  chat: { whole: true, go: async (p) => (await goto(p, `${show}/chat`), await p.waitForSelector("[data-chat]", { timeout: 15000 }).catch(() => {}), settle(p, 800)) },
  // A planned night (couch-night.js --plan): who's in, on Tonight's plate, and its watch along's start together.
  plan: { sheet: true, go: async (p) => (await tonightIn(p), (await tap(p.locator("[data-plan-open]").first())) ? settle(p, 1500) : "none") },
  together: {
    go: async (p) => {
      await tonightIn(p);
      const id = await p.locator("[data-plan]").first().getAttribute("data-plan", { timeout: 4000 }).catch(() => null);
      if (!id) return "none";
      await goto(p, `${show}/tonight?page=watch&ep=${EP}&plan=${id}`);
      await settle(p, 1500);
    },
  },
  // What whoever runs the games has to chase: who hasn't.
  seewho: { sheet: true, go: async (p) => (await tonightIn(p), (await tap(p.getByText("See who").first())) ? settle(p, 5000) : "none") },
  // The next episode's start: who's on it now, or who's in together (couch-night.js --plan).
  wastart: { go: async (p) => (await goto(p, `${show}/tonight?page=watch&ep=${EP}`), settle(p, 1500)) },
  board: {
    go: async (p) => {
      // Your games' (or the couch's) cards, on the Games tab since Tonight A 2.0's part 3.
      await goto(p, `${show}/games`);
      const board = p.locator("[data-games-season], [data-games-couch]").first();
      if (!(await board.count())) return "none";
      await board.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await p.evaluate(() => scrollBy(0, -150));
      await settle(p, 600);
    },
  },
  // Every game's card on the Games tab (lane 7 part 16), the folded ones too: closed, then opened in place, each alone.
  cards: {
    go: async (p, dir) => {
      await goto(p, `${show}/games`);
      await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 }).catch(() => {});
      await settle(p, 800);
      await p.screenshot({ path: path.join(dir, "cards-top.png") });
      for (const f of ["[data-games-fold]", "[data-games-couch-fold]", "[data-finished-fold]"]) await tap(p.locator(f).first());
      await p.setViewportSize({ width: W, height: 2400 });
      await p.addStyleTag({ content: "nav{visibility:hidden!important}" });
      await settle(p, 500);
      const said = {};
      for (const w of arg("ws", WS.join(",")).split(",")) {
        const card = league(w) ? p.locator(`[data-game-card="${league(w)}"]`).first() : null;
        if (!card || !(await card.count())) continue;
        await card.screenshot({ path: path.join(dir, `closed-${w}.png`) });
        said[w] = [(await card.innerText()).replace(/\s+/g, " ")];
        if (!(await tap(card.locator("[data-board-toggle]").first()))) continue;
        await settle(p, 500);
        await card.screenshot({ path: path.join(dir, `open-${w}.png`) });
        said[w].push((await card.innerText()).replace(/\s+/g, " "));
        await tap(card.locator("[data-board-toggle]").first());
      }
      await p.setViewportSize({ width: W, height: H });
      fs.writeFileSync(path.join(dir, "cards.json"), JSON.stringify(said, null, 2));
    },
  },
  "open-W1": {
    go: async (p) => {
      await goto(p, `${show}/games`);
      const card = p.locator(`[data-glance-row="${league("W1")}"]`).first();
      if (await card.count()) {
        await card.scrollIntoViewIfNeeded();
        if (!(await tap(card.locator("[data-board-toggle]:not([disabled])").first()))) return "none";
        await settle(p, 1200);
        await card.evaluate((el) => el.scrollIntoView({ block: "start" }));
        await p.evaluate(() => scrollBy(0, -100));
      }
    },
  },
  // Every tab of a witness's game page, a whole-page frame each (tabs-W1-standings.png, tabs-W1-scores.png, ...): lane 2's Standings,
  // Scores and Matchup.
  ...Object.fromEntries(
    WS.map((w) => [
      `tabs-${w}`,
      {
        go: async (p, dir) => {
          if (!league(w)) return "none";
          await goto(p, `${show}/game/${league(w)}`);
          const ids = await p.locator("[data-league-tab-button]").evaluateAll((els) => els.map((el) => el.getAttribute("data-league-tab-button")));
          for (const id of ids) {
            await tap(p.locator(`[data-league-tab-button="${id}"]`).first());
            await settle(p, 900);
            await p.screenshot({ path: path.join(dir, `tabs-${w}-${id}.png`), fullPage: true });
          }
          await p.evaluate(() => scrollTo(0, 0));
        },
      },
    ])
  ),
  // The person's sheet from a lineup row (lane 2's player-scoring: the game's split, For, No points and Against), scrolled to it.
  ...Object.fromEntries(
    ["W1", "W4", "W5"].map((w) => [
      `cast-${w}`,
      {
        go: async (p) => {
          if (!league(w)) return "none";
          await goto(p, `${show}/game/${league(w)}`);
          if (!(await tap(p.locator("[data-cast-name]").first()))) return "none";
          await settle(p, 1500);
          const split = p.locator("[data-game-split]").first();
          if (await split.count()) await split.evaluate((el) => el.scrollIntoView({ block: "start" }));
          await p.waitForTimeout(400);
        },
      },
    ])
  ),
  ...Object.fromEntries(WS.map((w) => [`page-${w}`, { whole: true, go: (p) => (league(w) ? goto(p, `${show}/game/${league(w)}`) : Promise.resolve("none")) }])),
  ...Object.fromEntries(
    WS.map((w) => [
      `life-${w}`,
      {
        go: async (p, dir) => {
          if (!league(w)) return "none";
          await goto(p, `${show}/game/${league(w)}`);
          const card = p.locator("[data-life-card]").first();
          if (!(await card.count())) return "none";
          const track = p.locator("[data-end-track]").first();
          if (await track.count()) {
            await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
            const n = await p.locator("[data-end-card]").count();
            for (let k = 0; k < n; k++) {
              await track.evaluate((el, i) => el.scrollTo({ left: i * 338, behavior: "instant" }), k);
              await p.waitForTimeout(500);
              await p.screenshot({ path: path.join(dir, `life-${w}-${k + 1}.png`) });
            }
            await track.evaluate((el) => el.scrollTo({ left: 0, behavior: "instant" }));
          }
          // Standings (Who's in before the start), the tab under the card.
          const tab = p.locator('[data-league-tab-button="standings"]').first();
          if (await tab.count()) {
            await tap(tab);
            await settle(p, 900);
            await p.screenshot({ path: path.join(dir, `life-${w}-standings.png`), fullPage: true });
            await goto(p, `${show}/game/${league(w)}`);
          }
          await p.evaluate(() => scrollTo(0, 0));
        },
      },
    ])
  ),
  wa: { go: (p) => watchIn(p) },
  score: {
    go: async (p) => {
      await watchIn(p);
      if (!(await tap(p.locator("[data-score-it]").first()))) return "none";
      await p.waitForTimeout(900);
      // The night's last stage: who went home (an earlier one can be a tribe's).
      const ids = await p.locator("[data-stage]:visible").evaluateAll((els) => els.map((e) => e.getAttribute("data-stage")).filter((s) => s !== "other"));
      if (!ids.length || !(await tap(p.locator(`[data-stage="${ids.at(-1)}"]:visible`).first()))) return "none";
      await p.locator("[data-stage-faces]").first().waitFor({ timeout: 8000 });
      await p.waitForTimeout(900);
    },
  },
  // A witness's waivers page (lane 2's three questions: open until when, who to replace, who's free or taken), first view and whole.
  ...Object.fromEntries(
    WS.map((w) => [
      `waivers-${w}`,
      {
        go: async (p, dir) => {
          if (!league(w)) return "none";
          await goto(p, `${show}/waivers?game=${league(w)}`);
          await p.screenshot({ path: path.join(dir, `waivers-${w}-whole.png`), fullPage: true });
        },
      },
    ])
  ),
  // The waivers page's first claim sheet opened (lane 2 part 3: the holders' faces and, in an exclusive game, the taken at its foot).
  ...Object.fromEntries(
    WS.map((w) => [
      `claim-${w}`,
      {
        go: async (p, dir) => {
          if (!league(w)) return "none";
          await goto(p, `${show}/waivers?game=${league(w)}`);
          if (!(await tap(p.locator("[data-swap], [data-wv-slot], [data-wv-in]").first()))) return "none";
          await settle(p, 1500);
          await p.screenshot({ path: path.join(dir, `claim-${w}-whole.png`), fullPage: true });
          const foot = p.locator("[data-wv-sheet-taken]").first();
          if (await foot.count()) {
            await foot.evaluate((el) => el.scrollIntoView({ block: "center" }));
            await settle(p, 400);
            await p.screenshot({ path: path.join(dir, `claim-${w}-taken.png`) });
          }
          await p.evaluate(() => scrollTo(0, 0));
        },
      },
    ])
  ),
  // The overview with one game's chip opened (its row: the fact and your people), before its door.
  ...Object.fromEntries(
    WS.map((w) => [
      `chip-${w}`,
      {
        go: async (p) => {
          await watchIn(p);
          const chip = p.locator(`[data-wa-chip][aria-label^="${NAMES[w]}"]`).first();
          if (!(await chip.count())) return "none";
          await tap(chip);
          // A game of questions' row reads its sheet (lane 5, C34): until the network is quiet.
          await settle(p, 1200);
        },
      },
    ])
  ),
  ...Object.fromEntries(
    WS.map((w) => [
      `door-${w}`,
      {
        // The door whole too (lane 7 part 10: a lineup's compare and bench sit under the first view).
        sheet: true,
        go: async (p) => {
          await watchIn(p);
          const chip = p.locator(`[data-wa-chip][aria-label^="${NAMES[w]}"]`).first();
          if (!(await chip.count())) return "none";
          await tap(chip);
          await p.waitForTimeout(500);
          if (!(await tap(p.locator("[data-open] [data-wa-door]").first()))) return "none";
          await settle(p, 1500);
        },
      },
    ])
  ),
  // Lane 7 part 10: the door with its first pair that differs opened (a lineup game's moments, for, nothing and against), scrolled to.
  ...Object.fromEntries(
    WS.map((w) => [
      `pair-${w}`,
      {
        sheet: true,
        go: async (p) => {
          await watchIn(p);
          const chip = p.locator(`[data-wa-chip][aria-label^="${NAMES[w]}"]`).first();
          if (!(await chip.count())) return "none";
          await tap(chip);
          await p.waitForTimeout(500);
          if (!(await tap(p.locator("[data-open] [data-wa-door]").first()))) return "none";
          await settle(p, 1500);
          const card = `[data-game-card="${league(w)}"]`;
          const face = p.locator(`${card} [data-compare-face]`).first();
          if (!(await tap(face))) return "none";
          await p.waitForTimeout(500);
          await p.locator(`${card} [role=region]`).first().scrollIntoViewIfNeeded().catch(() => {});
          await p.waitForTimeout(400);
        },
      },
    ])
  ),
  // Every game's row and door on one watch along (lane 8 part 3; --ws=W19,W5: which, all by default), about 5 s a game where chip-W1 and
  // door-W1 load the page each: row-W19.png (the overview: the chips and its row), look-W19.png (the phone with its door open) and
  // card-W19.png (its card alone, whole).
  each: {
    go: async (p, dir) => {
      await watchIn(p);
      const chips = await p.locator("[data-wa-chip]").evaluateAll((els) => els.map((e) => e.getAttribute("data-wa-chip")));
      const said = {};
      for (const w of arg("ws", WS.join(",")).split(",")) {
        if (!league(w) || !chips.includes(league(w))) continue;
        const chip = p.locator(`[data-wa-chip="${league(w)}"]`).first();
        await tap(chip);
        await p.waitForTimeout(700);
        const yours = p.locator("[data-wa-yours]").first();
        await yours.screenshot({ path: path.join(dir, `row-${w}.png`) });
        said[w] = [(await yours.innerText()).replace(/\s+/g, " ")];
        if (!(await tap(p.locator("[data-open] [data-wa-door]").first()))) continue;
        await p.waitForTimeout(1100);
        await p.screenshot({ path: path.join(dir, `look-${w}.png`) });
        const card = p.locator(`[data-game-card="${league(w)}"]`).first();
        if (!(await card.count())) continue;
        said[w].push((await card.innerText()).replace(/\s+/g, " "));
        await p.setViewportSize({ width: W, height: 2600 });
        await p.waitForTimeout(350);
        await card.screenshot({ path: path.join(dir, `card-${w}.png`) }).catch(() => {});
        await p.setViewportSize({ width: W, height: H });
        await p.waitForTimeout(250);
      }
      fs.writeFileSync(path.join(dir, "each.json"), JSON.stringify(said, null, 2));
    },
  },
  // Something on a game's page tapped (lane 8 part 4): --tap="W19@standings@[data-own-part=goals] li button;W1@standings@[data-scrub] button:first-child*3"
  // (a witness, its tab, or its address's query with a "?"; a selector's first match, *3 three times): tap-W19-1.png the whole page after.
  taps: {
    go: async (p, dir) => {
      const said = {};
      for (const [k, t] of arg("tap", "").split(";").filter(Boolean).entries()) {
        const [w, tab, sel0] = t.split("@");
        if (!league(w)) continue;
        await goto(p, `${show}/game/${league(w)}${tab.startsWith("?") ? tab : ""}`);
        await p.locator("[data-league-tab-button]").first().waitFor({ timeout: 20000 }).catch(() => {});
        await settle(p, 500);
        if (!tab.startsWith("?")) await tap(p.locator(`[data-league-tab-button="${tab}"]`).first());
        await settle(p, 700);
        const [, sel, n] = /^(.*?)(?:\*(\d+))?$/.exec(sel0 ?? "");
        for (let i = 0; sel && i < Number(n ?? 1); i++) await tap(p.locator(sel).first());
        await settle(p, 600);
        await p.screenshot({ path: path.join(dir, `tap-${w}-${k + 1}.png`), fullPage: true });
        said[t] = (await p.locator("body").innerText()).replace(/\s+/g, " ");
      }
      fs.writeFileSync(path.join(dir, "taps.json"), JSON.stringify(said, null, 2));
    },
  },
  // Every game's page in one browser (lane 8 part 4; --ws=W19,W5: which, all by default; --tabs=standings,mine: which tabs): look-W19.png
  // (the phone as the page opens), a whole-page frame a tab (page-W19-standings.png ...) and each tab's words in pages.json.
  pages: {
    go: async (p, dir) => {
      const file = path.join(dir, "pages.json");
      const said = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      const tabs = arg("tabs", "").split(",").filter(Boolean);
      for (const w of arg("ws", WS.join(",")).split(",")) {
        if (!league(w)) continue;
        await goto(p, `${show}/game/${league(w)}`);
        await p.locator("[data-league-tab-button]").first().waitFor({ timeout: 20000 }).catch(() => {});
        await settle(p, 500);
        await p.screenshot({ path: path.join(dir, `look-${w}.png`) });
        said[w] = { look: await firstView(p), over: await overlapsIn(p, H).catch(() => []) };
        const ids = await p.locator("[data-league-tab-button]").evaluateAll((els) => els.map((el) => el.getAttribute("data-league-tab-button")));
        for (const id of ids) {
          if (tabs.length && !tabs.includes(id)) continue;
          await tap(p.locator(`[data-league-tab-button="${id}"]`).first());
          await settle(p, 700);
          // A tab whose own reads are slow (Your answers reads a night at a time) is shot once nothing on it is loading.
          await p.waitForFunction(() => !document.querySelector("[role=tabpanel] [aria-busy]"), null, { timeout: 10000 }).catch(() => {});
          await p.waitForTimeout(150);
          await p.screenshot({ path: path.join(dir, `page-${w}-${id}.png`), fullPage: true });
          said[w][id] = (await p.locator("body").innerText()).replace(/\s+/g, " ");
        }
      }
      fs.writeFileSync(file, JSON.stringify(said, null, 2));
    },
  },
  reveal: {
    go: async (p) => {
      // The latest results' reveal (a replay when it's been seen), past its first beat to the games.
      await goto(p, `${show}/tonight?page=reveal&ep=${WORLD.through}&watched=1`);
      await settle(p, 2500);
    },
  },
  // Only its end slides (lane 8 part 2), one frame a game by its name (end-lineup-league.png ...) and your season (end-season.png), each once
  // its picture has drawn and its winner landed. --film=W1: that game's slide again, a frame every 200 ms from its first (film-1.png ...).
  ends: {
    go: async (p, dir) => {
      await goto(p, `${show}/tonight?page=reveal&ep=${WORLD.through}&watched=1`);
      await p.waitForFunction(() => /Skip/.test(document.body.innerText), null, { timeout: 40000 }).catch(() => {});
      await settle(p, 1500);
      const film = NAMES[arg("film", "")] ?? null;
      const next = async (key) => {
        await p.locator("[data-stage]").focus();
        await p.keyboard.press(key);
        await p.evaluate(() => document.activeElement?.blur());
      };
      for (let k = 0; k < 90; k++) {
        const at = await p.evaluate(() => {
          const w = document.querySelector("[data-reveal-winner]");
          if (w) return w.firstElementChild.textContent.split(" · ").slice(0, -1).join(" · ").trim();
          return document.querySelector("[data-reveal-season]") ? "season" : null;
        });
        if (!at) {
          await next("ArrowRight");
          await p.waitForTimeout(60);
          continue;
        }
        await p.waitForTimeout(2400);
        await p.screenshot({ path: path.join(dir, `end-${at.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`) });
        if (at === film) {
          await next("ArrowLeft");
          await p.waitForTimeout(300);
          await next("ArrowRight");
          for (let i = 1; i <= 10; i++) {
            await p.screenshot({ path: path.join(dir, `film-${i}.png`) });
            await p.waitForTimeout(110);
          }
        }
        if (at === "season") break;
        await next("ArrowRight");
        await p.waitForTimeout(60);
      }
    },
  },
  // Every beat of that reveal, one frame each (beats-1.png, beats-2.png, ...): the game slides, the winners' slides, your season.
  // Saved by the step itself; the runner's own frame is the last beat.
  beats: {
    go: async (p, dir) => {
      await goto(p, `${show}/tonight?page=reveal&ep=${WORLD.through}&watched=1`);
      // The reveal's answer is in once its top button is Skip (a cold server takes longer than a settle).
      await p.waitForFunction(() => /\bSkip\b/.test(document.body.innerText), null, { timeout: 40000 }).catch(() => {});
      await settle(p, 1500);
      let last = "";
      for (let k = 1; k <= Number(arg("beats", "14")); k++) {
        await p.waitForTimeout(1400);
        // Your season's race draws an episode at a time (up to 2.4 s): its frame once it's whole.
        if (await p.locator("[data-reveal-race]").count()) await p.waitForTimeout(1400);
        const words = await p.evaluate(() => document.body.innerText).catch(() => "");
        if (words === last) break;
        last = words;
        await p.screenshot({ path: path.join(dir, `beats-${k}.png`) });
        await tapStage(p.locator('[aria-label="The reveal"] [data-stage]').first());
      }
    },
  },
};

const GROUPS = arg("groups", "").split(";").filter(Boolean).map((g) => ({ tag: g.split("=")[0], w: g.split("=")[1].split(",") }));
/** One group of witnesses alone on the couch's screens (null: every game again). */
async function only(w) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL || "" });
  try {
    await require("./game-types-world").only(pool, WORLD, w);
  } finally {
    await pool.end();
  }
}

(async () => {
  const record = {};
  for (const g of GROUPS.length ? GROUPS : [null]) {
  if (g) await only(g.w);
  const tag = g ? `-${g.tag}` : "";
  for (const who of WHO) {
    const user = draft ? `zt_dr_${who}` : `zt_nd_${who}`;
    current = who;
    const dir = path.join(OUT, LABEL, `${WORLD.state}${WORLD.held ? "-held" : ""}-${who}`);
    fs.mkdirSync(dir, { recursive: true });
    const b = await open({ user, pass: "zt-pass-12345", width: W, height: H, motion: arg("motion", undefined) });
    const p = b.page;
    await p.context().addInitScript(() => {
      try {
        localStorage.setItem("gys_tour", "off");
      } catch {}
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      });
    });
    await p.context().addCookies([{ name: "gys_tour", value: "off", url: BASE }]).catch(() => {});
    let cut = [];
    let down = [];
    let off = new Map();
    if (WORLD.names) {
      const shoot = p.screenshot.bind(p);
      p.screenshot = async (o) => {
        for (const c of await cutIn(p, WORLD.names)) cut.push({ frame: path.basename(o.path, ".png"), ...c });
        for (const [words, by] of await offLine(p)) off.set(words, by);
        // A whole page's frame: words over words all the way down it (a name run over the next square's).
        if (o.fullPage) down.push(...(await overlapsDown(p, H).catch(() => [])));
        return shoot(o);
      };
    }
    for (const view of VIEWS) {
      const step = STEPS[view];
      if (!step) continue;
      const t0 = Date.now();
      cut = [];
      down = [];
      off = new Map();
      try {
        const r = await step.go(p, dir);
        if (r === "none") {
          record[`${who}/${view}${tag}`] = { none: true };
          continue;
        }
        await p.screenshot({ path: path.join(dir, `${view}${tag}.png`) });
        if (step.whole) await p.screenshot({ path: path.join(dir, `${view}${tag}-whole.png`), fullPage: true });
        const words = await firstView(p);
        const over = [...(await overlapsIn(p, H).catch(() => [])), ...down];
        if (step.sheet) await sheetWhole(p, path.join(dir, `${view}${tag}-whole.png`));
        record[`${who}/${view}${tag}`] = { words, over, ...(WORLD.names ? { cut, off: [...off] } : {}), ms: Date.now() - t0 };
      } catch (e) {
        record[`${who}/${view}${tag}`] = { error: String(e.message || e).split("\n")[0] };
      }
    }
    await b.close();
    if (schedule) {
      await aired(false);
      schedule = null;
    }
    console.log(`[game-types-shots] ${LABEL} ${WORLD.state} ${who}${tag}: ${dir}`);
  }
  }
  if (GROUPS.length) await only(null);
  const file = path.join(OUT, LABEL, `${WORLD.state}${WORLD.held ? "-held" : ""}-shots.json`);
  // Merged into what's there, so a run per person (or per view) keeps the others' words.
  const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  fs.writeFileSync(file, JSON.stringify({ ...kept, ...record }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
