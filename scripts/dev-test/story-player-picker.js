// Dev-only: BACKLOG 350's screenshot story, every list of a sport's players in the player row (docs/design-round/player-picker-350-*),
// on a real NFL season: nfl-slate-fixture.js (the recorded 2026 NFL through the stand-in ESPN, every app read pointed at it by the
// x-gys-sports header; its leaders built from the recording's box scores), at the app's own clock (the recorded weeks still to play
// played on, as story-sports-scope.js does). zt_nfl_ann starts the NFL's season game, three computer players fill the seats, the draft
// starts and runs to Ann's turn on the app's own reads. Then, as Ann at --width:
//   draft          the draft room on her turn: search, positions, each row's points a game in this game's scoring, the star
//   draft-rb       the RB chip
//   draft-player   a row's name: the player's sheet over the room
//   players        the season's Players tab, everyone: each row its own position's number, with its unit
//   players-rb     the RB chip: one column (rushing), bars against the best
//   lineup-stats   (after the draft, Ann's seat drafted for her) Your moves' lineup, Stats: this game's points, then the sport's chips
//   lineup-sport   the Stats side on the sport's first chip
//   game-table     the game page's Everyone in this game: faces, weekly points, who holds them
//
//   node scripts/dev-test/story-player-picker.js [--out=.ui-atlas/stories/player-picker-350] [--width=390 --height=844]
//                                                [--only=draft,players,...] [--keep]
// Needs the dev server (BASE) on this checkout, the local database and the recording (espn-snapshot.js record). Rows: the fixture's
// (zt-nfl-*), removed at the end unless --keep. Prints PASS/FAIL per frame and any OVERLAP of words.
const fs = require("fs");
const path = require("path");
const fx = require("./nfl-slate-fixture");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const keep = args.includes("--keep");
const OUT = path.resolve(opt("out", ".ui-atlas/stories/player-picker-350"));
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const ONLY = opt("only", "") ? new Set(opt("only", "").split(",")) : null;
const want = (id) => !ONLY || ONLY.has(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
async function frame(page, id) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await sleep(900);
  await page.screenshot({ path: path.join(OUT, `${id}.png`) });
  const words = await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"]')].pop() ?? document.body).innerText);
  fs.writeFileSync(path.join(OUT, `${id}.txt`), words);
  for (const [a, b] of await overlapsIn(page, H)) console.log(`OVERLAP ${id}: "${a}" on "${b}"`);
  console.log(`PASS ${id}`);
}
async function step(id, fn) {
  if (!want(id)) return;
  try {
    await fn();
  } catch (e) {
    failed++;
    console.log(`FAIL ${id}: ${(e.message || String(e)).split("\n")[0]}`);
    // What was on screen instead, to see why.
    if (page) await page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
  }
}
let page = null;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const w = await fx.up({ people: 4, at: new Date().toISOString(), postseason: true });
  try {
    const { readyLeague } = fx.app("../../src/lib/server/league-read.ts");
    const { withLeagueLock } = fx.app("../../src/lib/server/db.ts");
    const { addBot } = fx.app("../../src/lib/game/computer-players.ts");
    const S = fx.app("../../src/lib/game/state-logic.js");
    const read = async (id) => readyLeague(id, await w.league(id));
    const s = await w.start("ann", { seasonId: w.seasonId, game: "season", tell: false });
    let annSeat = null;
    await withLeagueLock(s.leagueId, (st) => {
      annSeat = st.players[0]?.id ?? null;
      for (let i = st.players.length; i < 4; i++) addBot(st, "normal");
      for (const p of st.players) if (p.id !== annSeat) p.automated = true;
      S.DraftLogic.forceStart(st);
    });
    let st = await read(s.leagueId);
    for (let i = 0; i < 20 && S.DraftLogic.currentTurn(st)?.playerId !== annSeat && !S.DraftLogic.currentTurn(st)?.isComplete; i++) st = await read(s.leagueId);
    console.log(`season game ${s.leagueId}: ${st.draftPicksMade} picks made, on the clock: ${S.DraftLogic.currentTurn(st)?.playerId === annSeat ? "Ann" : "someone else"}`);

    const b = await open({ user: "zt_nfl_ann", pass: fx.PASSWORD, width: W, height: H, motion: "reduce", headers: { "x-gys-sports": w.espn.url } });
    const p = b.page;
    page = p;
    const go = (url) => p.goto(`${b.BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 90000 });

    await step("draft", async () => {
      await go(`/show/${w.seasonId}/draft`);
      await p.locator("[data-draft-list] [data-open-row]").first().waitFor({ timeout: 90000 });
      await p.locator("[data-draft-lead] b").first().waitFor({ timeout: 30000 }).catch(() => {});
      await p.locator("[data-draft-list]").evaluate((e) => e.scrollIntoView({ block: "start" }));
      await frame(p, "draft");
    });
    await step("draft-rb", async () => {
      await p.locator('[data-draft-pos="RB"]').click({ timeout: 15000 });
      await sleep(600);
      await p.locator("[data-draft-list]").evaluate((e) => e.scrollIntoView({ block: "start" }));
      await frame(p, "draft-rb");
    });
    await step("draft-player", async () => {
      await p.locator("[data-draft-list] [data-open-row]").first().click({ timeout: 15000 });
      await p.locator('[role="dialog"]').last().waitFor({ timeout: 15000 });
      await sleep(1200);
      await frame(p, "draft-player");
      await p.keyboard.press("Escape");
    });

    // The rest of the draft, Ann's seat drafted for her.
    await withLeagueLock(s.leagueId, (x) => {
      for (const q of x.players) q.automated = true;
    });
    st = await read(s.leagueId);
    for (let i = 0; i < 30 && !S.DraftLogic.currentTurn(st)?.isComplete; i++) st = await read(s.leagueId);
    console.log(`draft ${S.DraftLogic.currentTurn(st)?.isComplete ? "done" : "NOT done"}: ${st.draftPicksMade} picks`);

    await step("players", async () => {
      await go(`/show/${w.seasonId}/cast`);
      await p.locator("[data-sport-list] [data-open-row]").first().waitFor({ timeout: 90000 });
      await sleep(1500);
      await frame(p, "players");
    });
    await step("players-rb", async () => {
      await p.locator('[data-positions] [role="radio"]').filter({ hasText: /^RB$/ }).click({ timeout: 15000 });
      await sleep(900);
      await frame(p, "players-rb");
    });
    await step("game-table", async () => {
      await go(`/show/${w.seasonId}/game/${s.leagueId}`);
      const door = p.locator("[data-door-table] button, [data-door-table] a").first();
      await p.locator("[data-week-change], [data-door-table]").first().waitFor({ timeout: 60000 });
      // A game with no week scored yet has no table to open (a season game made today): said, not failed.
      if (!(await door.count())) return console.log("SKIP game-table: no week scored yet, so no Everyone in this game");
      await door.click();
      await p.locator("[data-game-table]").waitFor({ timeout: 60000 });
      await sleep(1200);
      await frame(p, "game-table");
    });
    await step("lineup-stats", async () => {
      await go(`/show/${w.seasonId}/game/${s.leagueId}`);
      const door = p.locator("[data-week-change]").or(p.getByRole("button", { name: /lineup/i })).first();
      await door.waitFor({ timeout: 60000 });
      await door.click();
      const stats = p.locator('[role="dialog"]').last().getByRole("radio", { name: "Stats" }).or(p.locator('[role="dialog"]').last().getByRole("button", { name: "Stats" })).first();
      await stats.waitFor({ timeout: 30000 });
      await stats.click();
      await p.locator("[data-lineup-stats]").waitFor({ timeout: 30000 });
      await sleep(1500);
      await frame(p, "lineup-stats");
    });
    await step("lineup-sport", async () => {
      const chip = p.locator("[data-lineup-chips] [role='radio'], [data-lineup-chips] button").nth(1);
      await chip.click({ timeout: 15000 });
      await sleep(1000);
      await frame(p, "lineup-sport");
    });
    await b.close().catch(() => {});
  } finally {
    await fx.finish(w, { keep });
  }
  console.log(failed ? `${failed} FAILED` : "ALL PASS");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
