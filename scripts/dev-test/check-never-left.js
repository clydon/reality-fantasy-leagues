// BACKLOG 248 (PLAYTEST-REPORT finding 21): someone the results never sent home once the winner's crowned. On new-fixture.js's couch
// brought up as a 6-episode season through its finale (Episode 6 crowns the Sole Survivor and sends the rest home), one finalist's
// exit is taken back out of every linked game with the engine's own write (StateLogic.removeElimination: an exit held, or one no
// answer files). Then, on the real routes:
//   the scoring   the Outlast's castaway values: the one still in stops below the winner (state-logic crownCap)
//   the job       alex (runs every game, has seen the finale): Backstage's needs carry "When did <name> go home?" for Episode 6;
//                 riley (a Helper on the lineup, seen through 6) too; sam (plays only) gets no job
//   the screens   at --width (390): Games you run's Needs you row, the runner line under the show's strip, and its Add opening
//                 Something wrong on them at "Missing from Episode 6", the note begun; sent, it's a flag for the shared check.
//                 Screenshots to --out
//   the waivers   (BACKLOG 380) no game on the couch opens a waiver week on the finale's exits
//
//   node scripts/dev-test/check-never-left.js [--out=.ui-atlas/stories/never-left] [--width=390] [--keep]
// Needs the dev server (BASE in .env.local) running this checkout and the local database. zt_nd rows only, never a real account;
// takes the couch down after unless --keep. Never beside another check on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/never-left"));
const WIDTH = Number(opt("width", 390));
const KEEP = args.includes("--keep");
let bad = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) bad++;
};

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  fs.mkdirSync(OUT, { recursive: true });
  const f = await fixture.up(pool, { episodes: 6, through: 6, seen: { alex: 6, riley: 6, jordan: 6, sam: 4 } });
  try {
    console.log(`[never-left] ${BASE}`);
    // The finale's last finalist before the winner: their exit taken back out of every game on the couch.
    let name = null;
    for (const id of [f.leagues.outlast, f.leagues.lineup, f.leagues.pool]) {
      const { state } = (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0];
      const finale = state.episodes.find((e) => e.number === 6);
      const finalist = state.castaways.filter((c) => c.exitEpisodeId === finale.id && c.exitMethod !== "Sole Survivor").sort((a, b) => b.placementOrder - a.placementOrder)[0];
      name = finalist.name;
      S.removeElimination(state, finale.id, finalist.id);
      await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, JSON.stringify(state)]);
    }
    console.log(`[never-left] ${name} never left`);

    const outlast = (await pool.query("SELECT state FROM leagues WHERE id = $1", [f.leagues.outlast])).rows[0].state;
    S.migrateLeagueState(outlast);
    const winner = S.seasonWinner(outlast);
    const still = outlast.castaways.find((c) => c.name === name);
    const pts = (c) => S.EliminationOrderScoringStrategy.castawayPoints(outlast, c);
    ok(!!winner && still.status === "active", "the winner's crowned, and one finalist is still in", `${winner?.name} · ${still.status}`);
    ok(pts(still) < pts(winner), "still in scores below the winner", `${pts(still)} vs ${pts(winner)}`);

    const need = async (who) => {
      const a = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
      const r = await a.call("GET", `/api/seasons/${f.seasonId}/backstage?couch=${f.couchId}`);
      return { status: r.status, need: (r.body?.needs ?? []).find((n) => n.id === "neverLeft") ?? null };
    };
    const alex = await need("alex");
    ok(alex.need?.title === `When did ${name} go home?` && alex.need.episode === 6, "alex is asked when they went home", alex.need?.title ?? `${alex.status}`);
    ok(/scores below the winner till it's in/.test(alex.need?.detail ?? ""), "and why it matters", alex.need?.detail);
    const riley = await need("riley");
    ok(!!riley.need, "riley (a Helper) is asked too", riley.need?.title ?? `${riley.status}`);
    const sam = await need("sam");
    ok(!sam.need, "sam (plays only) isn't", `${sam.status}`);

    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "reduce" });
    try {
      const p = b.page;
      await p.goto(`${BASE}/show/${f.seasonId}/backstage`, { waitUntil: "networkidle" });
      const row = p.locator('[data-job="neverLeft"]');
      await row.waitFor({ timeout: 30000 });
      ok((await row.textContent()).includes(`When did ${name} go home?`), "Games you run: Needs you names them");
      await p.locator("[data-runner-jobs]").screenshot({ path: path.join(OUT, `needs-you-${WIDTH}.png`) });
      await p.goto(`${BASE}/show/${f.seasonId}`, { waitUntil: "networkidle" });
      const line = p.locator('[data-runner-line="neverLeft"]');
      await line.waitFor({ timeout: 30000 });
      ok((await line.textContent()).includes("Add"), "the runner line under the strip: Add");
      await p.screenshot({ path: path.join(OUT, `runner-line-${WIDTH}.png`) });
      await line.locator("a").click();
      await p.waitForURL(/\/cast\?flag=6/, { timeout: 30000 });
      const sheet = p.locator('[data-dispute="why"]');
      await sheet.waitFor({ timeout: 30000 });
      ok((await p.getByText("Missing from Episode 6").count()) > 0, "Add opens Something wrong at Missing from Episode 6");
      const note = sheet.locator("textarea").first();
      ok((await note.inputValue()).startsWith(`${name} went home in Episode 6: `), "the note begun with who and when", await note.inputValue());
      await note.fill(`${name} went home in Episode 6: Lost Fire-Making`);
      await p.screenshot({ path: path.join(OUT, `flag-${WIDTH}.png`) });
      await p.locator("[data-dispute-send]").click();
      await p.getByText(/^Sent\./).first().waitFor({ timeout: 30000 });
      ok(true, "sent to the shared check");
      // The show page's watch-along calls answer a finished season with a 409 (the calls lane's route, noticed 2026-12-04): not this check's.
      const errors = b.errors.filter((e) => !/\/watch\/\d+\/calls/.test(e));
      ok(!errors.length, "no page errors", errors.join(" | "));
    } finally {
      await b.close();
    }
    // BACKLOG 380: the pages read (each read syncs waivers), no game opened a waiver week on the finale's exits.
    const { rows: weeks } = await pool.query("SELECT name, state->'midSeason'->'waivers'->'periods' AS ps FROM leagues WHERE id = ANY($1::uuid[])", [Object.values(f.leagues)]);
    const late = weeks.flatMap((r) => (r.ps ?? []).filter((x) => x.episode >= 6).map((x) => `${r.name}: after Episode ${x.episode}, ${x.phase}`));
    ok(!late.length, "no waiver week after the crowning (BACKLOG 380)", late.join(" | "));
  } finally {
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `[never-left] ${bad} failed` : "[never-left] all ok");
  process.exit(bad ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
