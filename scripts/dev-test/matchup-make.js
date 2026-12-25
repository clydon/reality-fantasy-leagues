// Dev-only test bank: the user's one-matchup games made by tapping Start a game at 390 (round e3x; PLAN-e2e-games.md row 28): each
// recipe opens the Games tab's Game-night draft on the run's game, sets What scores, Positions and Pick from as a person would, shoots
// the setup (first view and whole), taps Start, and reads back the game the server stored (its pool, needs, team size and points),
// so a check says whether what was set is what was made. Then the draft room of the first made game, its list as the drafter sees it.
//
//   node scripts/dev-test/e2e-play.js explore --mark=made --base=matchup --name=matchup-couch-own --seats=5 --base-url=http://localhost:3131
//   node scripts/dev-test/matchup-make.js --league=football/zt-e2e-matchup-couch-own --user=zt_e2e_s5_maker --couch=<id>
//        [--recipes=td-two,yds-two,qb-wr-wr-def,qb-def,td-both,captain] [--team=17] [--base-url=http://localhost:3131] [--out=.ui-atlas/e2e/matchup-make]
//   node scripts/dev-test/e2e-play.js explore --done …   (the made games go with the explored copy)
//
// Writes made.json (each recipe: what was tapped, the stored spec's parts, ok or why not). zt accounts and leagues only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const BASE = opt("base-url", "http://localhost:3131");
process.env.BASE = BASE;
const LEAGUE = opt("league");
const EVENT = opt("event", "401772795");
const USER = opt("user");
const COUCH = opt("couch");
const TEAM = opt("team", "17");
const OUT = path.resolve(opt("out", ".ui-atlas/e2e/matchup-make"));
if (!LEAGUE || !/^[a-z]+\/zt-/.test(LEAGUE) || !USER || !/^zt_/.test(USER)) throw new Error("--league=<a zt league> --user=<a zt account> --couch=<id>");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const E2E = require("./e2e-create");
const Tab = require("./league-tab");
const { Pool } = require("pg");

// Each recipe: the user's words, then the taps (in a person's order: what scores, then positions, then whose), then what the stored
// game must hold.
const RECIPES = {
  "td-two": { said: "Two Patriots fans: a WR and an RB each, most touchdowns", scores: "touchdowns", positions: { RB: 1, WR: 1 }, from: TEAM, want: { teams: [TEAM], needs: { RB: 1, WR: 1 }, each: 2, points: ["FRTD", "RECTD", "RETTD", "RTD"] } },
  "yds-two": { said: "Two Patriots fans: a WR and an RB each, most yards", scores: "yards", positions: { RB: 1, WR: 1 }, from: TEAM, want: { teams: [TEAM], needs: { RB: 1, WR: 1 }, each: 2, points: ["RECYDS", "RYDS"] } },
  "qb-wr-wr-def": { said: "QB, WR, WR, DEF from both teams, fantasy points", scores: null, positions: { QB: 1, WR: 2, DEF: 1 }, from: null, want: { teams: null, needs: { QB: 1, WR: 2, DEF: 1 }, each: 4 } },
  "qb-def": { said: "QB and DEF from both teams, fantasy points", scores: null, positions: { QB: 1, DEF: 1 }, from: null, want: { teams: null, needs: { QB: 1, DEF: 1 }, each: 2 } },
  "qb-flex": { said: "A QB and an RB/WR flex from both teams, fantasy points", scores: null, positions: { QB: 1, "W/R": 1 }, from: null, want: { teams: null, needs: { QB: 1, "W/R": 1 }, each: 2 } },
  "td-both": { said: "Both teams, any position, most touchdowns", scores: "touchdowns", positions: null, from: null, want: { teams: null, needs: null, each: 3, points: ["FRTD", "RECTD", "RETTD", "RTD"] } },
  // BACKLOG 471 (13): a captain at 1½×, on the plain Game-night draft.
  // BACKLOG 471: positions as a lineup's slots: four to start, two on the bench (everyone drafts 6).
  // (Four of you, two defenses in a game: a defense each can't be asked of four, so the sheet caps it; QB, WR, WR and RB instead.)
  "lineup-bench": { said: "Draft 6, start QB, WR, WR, RB", scores: null, positions: { QB: 1, RB: 1, WR: 2 }, bench: 2, from: null, want: { teams: null, needs: { QB: 1, RB: 1, WR: 2 }, each: 6, start: 4 } },
  "captain": { said: "The Game-night draft with a captain worth 1½×", scores: null, positions: null, from: null, captain: "1.5", want: { teams: null, needs: null, each: 3, captain: 1.5 } },
};

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const me = (await db.query('SELECT id FROM "user" WHERE username = $1', [USER])).rows[0];
  const { open } = require("./browser");
  const b = await open({ user: USER, pass: "zt-pass-12345", width: 390, height: 844, motion: "off", keep: true });
  const p = b.page;
  const out = [];
  const tap = (sel, why) => E2E.tap(p, sel, why);
  const seg = (data, v) => tap(`[data-setup-seg="${data}"] [data-option="${v}"]`, `${data} › ${v}`);
  for (const id of opt("recipes", Object.keys(RECIPES).join(",")).split(",")) {
    const r = RECIPES[id];
    const row = { id, said: r.said, taps: [] };
    try {
      await p.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
      if (COUCH) await p.evaluate((c) => localStorage.setItem("gys.couch", c), COUCH);
      await p.goto(`${BASE}/league/${LEAGUE}/games`, { waitUntil: "domcontentloaded" });
      await Tab.ready(p);
      await Tab.start(p, { event: EVENT, kind: "sp-game-draft" });
      await p.locator('[data-gallery="base"]:visible').first().waitFor({ timeout: 30000 });
      await p.waitForTimeout(800);
      await E2E.shot(p, path.join(OUT, `${id}-0-open.jpg`));
      if (r.scores) await seg("what-scores", r.scores), row.taps.push(`What scores › ${r.scores}`);
      if (r.positions) {
        await seg("positions", "set");
        row.taps.push("Positions › Set them");
        await p.waitForTimeout(300);
        // From the preset (one each of the first positions), each count as the recipe wants, a tap at a time.
        for (let pass = 0; pass < 3; pass++)
          for (const v of ["QB", "RB", "WR", "TE", "W/R", "W/R/T", "PK", "DEF"]) {
            const box = p.locator(`[data-setup-stepper="position-${v}"]`).first();
            if (!(await box.count())) continue;
            const now = Number((await box.innerText()).replace(/\D/g, "")) || 0;
            const want = r.positions[v] ?? 0;
            if (now < want) await box.locator('button[aria-label^="Raise"]').click(), row.taps.push(`${v} +`);
            else if (now > want) await box.locator('button[aria-label^="Lower"]').click(), row.taps.push(`${v} −`);
            await p.waitForTimeout(150);
          }
      }
      if (r.bench) {
        const box = p.locator('[data-setup-stepper="bench"]').first();
        for (let i = 0; i < r.bench; i++) await box.locator('button[aria-label^="Raise"]').click(), await p.waitForTimeout(150);
        row.taps.push(`On the bench › ${r.bench}`);
      }
      if (r.from) await seg("pick-from", r.from), row.taps.push(`Draft from › ${r.from}`);
      if (r.captain) await seg("captain", r.captain), row.taps.push(`A captain › ${r.captain}×`);
      await p.waitForTimeout(500);
      await E2E.shot(p, path.join(OUT, `${id}-1-set.jpg`));
      await E2E.shot(p, path.join(OUT, `${id}-1-set-full.jpg`), { whole: true });
      row.sentence = ((await p.locator("[data-gallery-summary]").first().innerText().catch(() => "")) || "").replace(/\s+/g, " ");
      const t0 = new Date();
      await tap("[data-gallery-start]", "Start");
      let lg = null;
      for (let i = 0; !lg && i < 20; i++) {
        lg = (await db.query("SELECT id, state FROM leagues WHERE created_by = $1 AND created_at >= $2 ORDER BY created_at DESC LIMIT 1", [me.id, t0])).rows[0];
        if (!lg) await p.waitForTimeout(1000);
      }
      if (!lg) throw new Error("Start made no game");
      // The game as the engine reads it back (StateLogic.gameOf: its spec with its defaults filled).
      const g = require("../../src/lib/game/state-logic.js").gameOf(lg.state);
      const where = (g.pool && g.pool.where) || {};
      const needs = Array.isArray(g.get && g.get.needs) ? Object.fromEntries(g.get.needs.map((n) => [n.value ?? n.label, n.n])) : null;
      if (Array.isArray(g.get && g.get.needs)) row.needsStored = g.get.needs;
      const points = Object.entries((g.score && g.score.points) || {}).filter(([, v]) => v).map(([k]) => k).sort();
      row.made = { leagueId: lg.id, teams: where.teams || null, positions: where.positions || null, needs, each: g.get && g.get.each, points, captain: (g.score && g.score.captain && g.score.captain.times) || null, start: (g.count && g.count.start) || null };
      const w = r.want;
      const why = [];
      if (JSON.stringify(w.teams) !== JSON.stringify(row.made.teams && row.made.teams.map(String))) why.push(`teams ${JSON.stringify(row.made.teams)}`);
      if (JSON.stringify(w.needs) !== JSON.stringify(needs && Object.fromEntries(Object.entries(needs).sort()) ) && JSON.stringify(w.needs && Object.fromEntries(Object.entries(w.needs).sort())) !== JSON.stringify(needs && Object.fromEntries(Object.entries(needs).sort()))) why.push(`needs ${JSON.stringify(needs)}`);
      if (w.each !== row.made.each) why.push(`each ${row.made.each}`);
      if (w.points && JSON.stringify(w.points) !== JSON.stringify(points)) why.push(`points ${points.join(",")}`);
      if (!row.made.positions) why.push("no scoring positions on the pool");
      if ((w.captain ?? null) !== row.made.captain) why.push(`captain ${row.made.captain}`);
      if ((w.start ?? null) !== row.made.start) why.push(`start ${row.made.start}`);
      row.ok = !why.length;
      row.why = why;
      await p.waitForTimeout(1500);
      await E2E.shot(p, path.join(OUT, `${id}-2-made.jpg`));
    } catch (e) {
      row.ok = false;
      row.why = [String(e.message).split("\n")[0]];
      await E2E.shot(p, path.join(OUT, `${id}-x.jpg`)).catch(() => {});
    }
    out.push(row);
    console.log(`${id}: ${row.ok ? "ok" : `NOT (${row.why.join("; ")})`} · ${row.sentence || ""}`);
  }
  // The draft room of the first made game: its list as the drafter sees it (only the pool's players), and its filter chips.
  const first = out.find((x) => x.made);
  if (first) {
    const season = (await db.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [(await db.query("SELECT state FROM leagues WHERE id = $1", [first.made.leagueId])).rows[0].state.settings.showId, Number((await db.query("SELECT state FROM leagues WHERE id = $1", [first.made.leagueId])).rows[0].state.settings.wikiSeason)])).rows[0];
    if (season) {
      await p.goto(`${BASE}/show/${season.id}/draft?game=${first.made.leagueId}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(4000);
      await E2E.shot(p, path.join(OUT, `room-${first.id}.jpg`));
      await E2E.shot(p, path.join(OUT, `room-${first.id}-full.jpg`), { whole: true });
      first.room = ((await p.locator("body").innerText()).replace(/\s+/g, " ")).slice(0, 600);
    }
  }
  fs.writeFileSync(path.join(OUT, "made.json"), JSON.stringify(out, null, 1));
  await b.close();
  await db.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
