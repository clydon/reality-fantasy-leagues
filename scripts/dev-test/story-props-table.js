// Dev-only: the prop sheet round's screenshot story (docs/design-round/props-table-spec.md, -first-view.md, -shape.md): a team's
// game named by its opponent ("Week 11 at Bengals", never "Game 10"), and a player question a stat settles answered from a table
// (the settling stat per game, last game, season; ranked; the rest folded), as the user met it on their phone (2026-11-23).
// On nfl-slate-fixture.js (the recorded NFL season through its stand-in ESPN; every app read pointed at it by the x-gys-sports
// header): a Prop sheet started on --team's next game, as Start a game's Play on one of a team's games starts it (sports/start.ts
// startSport: the team's whole season made, the game on that one game), as zt_nfl_ann.
//   page     the game page's first view: its name, the strip, the questions
//   table    scrolled to "Who throws for the most yards?": the table's first view
//   picked   its top row tapped (the pick, Save naming it)
//   sorted   sorted by the last game
//   stake    a betting pool's stake (--base=sp-bank): the player question's (after picked), half the bank
//   more     Everyone else opened
//   position the QB chip: every quarterback in the game, both teams, ranked
//   wide     the table scrolled sideways (the stat group's other counts)
//   sides    "Who wins?": both teams' whole names
//   player   the picked player's door: their season (the athlete sheet), over the page (BACKLOG 263)
//   tonight, episodes, games   the team's season's Tonight, Episodes and Games tabs: each game by its two teams (BACKLOG 262)
//   art-logos the game page's top with the couch's pictures for both teams (stand-ins: a square in each team's colour with its
//            abbreviation, uploaded as a member would, couch-pictures.ts); without them (page) it wears the league's art
// For each it keeps <prefix><id>.jpg and <prefix><id>.txt under --out, and prints OVERLAP lines (overlaps.js).
//
// Needs: the app (BASE, `npm run dev`), the local database and the NFL recording. Brings the fixture up and takes it down after unless
// --keep. Never beside another check on nfl-slate-fixture.js.
// Run:   BASE=http://localhost:3000 node scripts/dev-test/story-props-table.js [--team="Buffalo Bills"] [--prefix=after-]
//          [--base=sp-props|sp-bank] [--out=.ui-atlas/stories/props-table] [--width=390 --height=844] [--only=page,table] [--at=<ISO; default now>] [--keep]
const fs = require("fs");
const path = require("path");
const fx = require("./nfl-slate-fixture");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = opt("out", path.join(".ui-atlas", "stories", "props-table"));
const PREFIX = opt("prefix", "after-");
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const TEAM = opt("team", "Buffalo Bills");
// The start gallery's sports base to start (sports.json): sp-props, the Prop sheet; sp-bank, the Betting pool (its stakes).
const BASE_ID = opt("base", "sp-props");
const AT = opt("at", new Date().toISOString());
const ONLY = opt("only", "") ? new Set(opt("only", "").split(",")) : null;
const KEEP = args.includes("--keep");
const want = (id) => !ONLY || ONLY.has(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function frame(page, id) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  await page.screenshot({ path: path.join(OUT, `${PREFIX}${id}.jpg`), type: "jpeg", quality: 84 });
  const words = await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"]')].pop() ?? document.body).innerText);
  fs.writeFileSync(path.join(OUT, `${PREFIX}${id}.txt`), words);
  for (const [a, b] of await overlapsIn(page, H)) console.log(`OVERLAP ${id}: "${a}" on "${b}"`);
  console.log(`PASS ${id}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // Each passer's season line as ESPN's athlete stats would answer it (the table's full seasons: pick-stats.ts), added up from the
  // recording's own box scores (every recorded game, not only those the app keeps), so the numbers are the season's real ones.
  const edit = (input) => {
    const sum = new Map();
    for (const e of input.events) {
      if (!e.box || !e.at || Date.parse(e.at) > Date.parse(AT)) continue;
      for (const side of Object.values(e.box)) {
        const t = (side.tables || []).find((x) => x.name === "passing");
        if (!t) continue;
        const at = (l) => t.labels.indexOf(l);
        for (const r of t.rows) {
          const [c, a] = String(r.stats[at("C/ATT")] || "0/0").split("/").map(Number);
          const s = sum.get(r.id) || { gp: 0, cmp: 0, att: 0, yds: 0, td: 0, int: 0 };
          sum.set(r.id, { gp: s.gp + 1, cmp: s.cmp + c, att: s.att + a, yds: s.yds + Number(r.stats[at("YDS")] || 0), td: s.td + Number(r.stats[at("TD")] || 0), int: s.int + Number(r.stats[at("INT")] || 0) });
        }
      }
    }
    input.seasons = Object.fromEntries([...sum].map(([id, s]) => [id, [{ year: 2026, name: "passing", displayName: "Passing", labels: ["GP", "CMP", "ATT", "YDS", "TD", "INT"], stats: [s.gp, s.cmp, s.att, s.yds, s.td, s.int].map(String) }]]));
  };
  const w = await fx.up({ people: 4, at: AT, postseason: true, edit });
  let failed = false;
  try {
    // The team's next game still to play, as the recording (and its stand-in weeks) lists it.
    const events = [...w.weeks, ...(w.playoffWeeks ?? [])].flatMap((x) => x.games);
    const { input } = fx.recording();
    const team = (input.teams ?? []).find((t) => t.name === TEAM);
    if (!team) throw new Error(`no team called ${TEAM} in the recording`);
    const next = events.find((e) => e.at && Date.parse(e.at) > Date.now() && (e.home === team.id || e.away === team.id));
    if (!next) throw new Error(`${TEAM} have no game still to play`);
    // A one-game Pick'em on it makes the team's season (sports/start.ts teamSeasonFor), as Play on a team's game does; then the
    // gallery's Prop sheet (start-gallery sports.json sp-props, football's) on that one game, as the wizard starts it.
    const pickem = await w.start("ann", { game: "pickem", league: fx.LEAGUE, team: team.id, games: [next.id], tell: false });
    await w.settle(pickem.seasonId).catch(() => {});
    const { rows: ep } = await w.pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [pickem.seasonId, next.id]);
    const base = require("../../src/lib/game/start-gallery/sports.json").bases.find((x) => x.id === BASE_ID);
    const spec = { ...structuredClone(base.by.football.spec), span: { from: ep[0].episode, to: ep[0].episode } };
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const started = { ...(await startFromSpec(w.users.ann, pickem.seasonId, w.couchId, { spec, name: base.name, tell: false }, new Date())), seasonId: pickem.seasonId };
    console.log(`started ${started.name} on ${next.name} (${started.seasonId}, ${started.leagueId})`);
    // The daily job's sports part, so the team's played games have their lines kept (the table's numbers), as production's would.
    const d = await w.daily();
    const { rows: kept } = await w.pool.query("SELECT count(*)::int AS n FROM season_events e JOIN sports_events f USING (provider, league, event_id) WHERE e.season_id = $1 AND f.lines IS NOT NULL", [started.seasonId]);
    console.log(`the team's games with their lines kept: ${kept[0].n}${d.errors?.length ? ` (errors: ${d.errors.slice(0, 2).join("; ")})` : ""}`);
    const b = await open({ user: "zt_nfl_ann", pass: fx.PASSWORD, width: W, height: H, motion: "reduce", headers: { "x-gys-sports": w.espn.url } });
    const p = b.page;
    const tap = async (loc) => {
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await loc.click();
      await sleep(700);
    };
    const toView = async (loc, block = "start") => {
      await loc.evaluate((e, block) => e.scrollIntoView({ block }), block);
      await sleep(500);
    };
    try {
      await p.goto(`${b.BASE}/show/${started.seasonId}/game/${started.leagueId}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.locator('[data-game-move="questions"]').first().waitFor({ timeout: 90000 });
      await sleep(1500);
      if (want("page")) await frame(p, "page");
      // The questions load after the page (their numbers are asked of the provider): wait for them before looking.
      await p.locator("[data-question]").first().waitFor({ timeout: 90000 }).catch(() => {});
      await sleep(2500);
      const table = p.locator("[data-answer-table]").first();
      const hasTable = (await table.count()) > 0;
      console.log(hasTable ? "the player question is a table (after)" : "the player question is faces (before)");
      if (hasTable) {
        const q = table.locator("xpath=ancestor::*[@data-question][1]");
        if (want("table")) (await toView(q), await frame(p, "table"));
        if (want("picked")) {
          // The shared parts (docs/PLAN-player-stats.md): a row's ring picks.
          await tap(table.locator("[data-answer-face]").first());
          await toView(q);
          await frame(p, "picked");
        }
        if (want("stake")) {
          // A betting pool's stake (--base=sp-bank): on the player question (picked above, so its stake is open), half the bank.
          const stake = q.locator("[data-answer-stake]").first();
          if (await stake.count()) {
            await tap(stake.locator("[data-stake-preset]").nth(2));
            // Every other stake's slider tops out at what's left of the bank (the user, 2026-12-03: never past your balance).
            const tops = await p.locator("[data-stake-slider]").evaluateAll((els) => els.map((e) => e.max));
            const staked = await stake.locator("[data-stake-shown]").textContent();
            console.log(`staked ${staked} here; each stake's top: ${tops.join(", ")}`);
            await toView(stake, "center");
            await frame(p, "stake");
          }
        }
        if (want("more")) {
          const rest = table.locator("[data-pick-rest]").first();
          if (await rest.count()) (await tap(rest), await toView(q), await frame(p, "more"));
        }
        // Stats: the shared table, sorted by the last game, then scrolled sideways (the group's other counts).
        if (want("sorted") || want("wide")) {
          await tap(table.locator('[data-pick-view] [data-two-way="stats"]'));
          if (want("sorted")) (await tap(table.locator('[data-sort-col="last"]')), await toView(q), await frame(p, "sorted"));
          if (want("wide")) {
            await table.locator("[data-stats] > div").first().evaluate((e) => e.scrollTo({ left: e.scrollWidth }));
            await toView(q);
            await frame(p, "wide");
          }
          await tap(table.locator('[data-pick-view] [data-two-way="pick"]'));
        }
      }
      if (want("sides")) {
        const sides = p.locator("[data-answer-side]").first();
        if (await sides.count()) (await toView(sides.locator("xpath=ancestor::*[@data-question][1]")), await frame(p, "sides"));
      }
      if (want("player")) {
        // The player's name is their door now (docs/PLAN-player-stats.md: the ring picks, the name opens).
        const door = p.locator("[data-answer-table] [data-open-row]").first();
        if (await door.count()) {
          await tap(door);
          await p.locator('[role="dialog"]').last().waitFor({ timeout: 30000 });
          await sleep(1500);
          await frame(p, "player");
          await p.keyboard.press("Escape").catch(() => {});
          await sleep(600);
        }
      }
      for (const tab of ["tonight", "episodes", "games"]) {
        if (!want(tab)) continue;
        await p.goto(`${b.BASE}/show/${started.seasonId}/${tab}`, { waitUntil: "domcontentloaded", timeout: 90000 });
        await p.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
        await sleep(2500);
        await frame(p, tab);
      }
      if (want("art-logos")) {
        // The couch's pictures for both teams, as a member uploads them (stand-ins, never a real logo).
        const sharp = require("sharp");
        const { setCouchPicture, teamKey } = fx.app("../../src/lib/server/couch-pictures.ts");
        const { rows: lg } = await w.pool.query("SELECT sports_league FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [started.seasonId]);
        const league = /([a-z0-9-]+\/[a-z0-9.-]+)$/.exec(lg[0].sports_league)[1];
        const them = input.teams.find((t) => t.id === (next.home === team.id ? next.away : next.home));
        for (const t of [team, them]) {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" rx="28" fill="#${t.color || "444444"}"/><text x="128" y="150" font-family="Arial" font-weight="700" font-size="72" fill="#fff" text-anchor="middle">${t.abbreviation || t.name.slice(0, 3)}</text></svg>`;
          await setCouchPicture(w.couchId, teamKey(league, t.id), { bytes: await sharp(Buffer.from(svg)).png().toBuffer(), type: "image/png" }, w.users.ann.id, "upload");
        }
        await p.goto(`${b.BASE}/show/${started.seasonId}/game/${started.leagueId}`, { waitUntil: "domcontentloaded", timeout: 90000 });
        await p.locator('[data-game-move="questions"]').first().waitFor({ timeout: 90000 });
        await sleep(2500);
        await frame(p, "art-logos");
      }
      if (b.errors?.length) console.log("page errors:", b.errors.slice(0, 3));
    } finally {
      await b.close();
    }
  } catch (e) {
    failed = true;
    console.error(e);
  } finally {
    await fx.finish(w, { keep: KEEP });
  }
  process.exit(failed ? 1 : 0);
})();
