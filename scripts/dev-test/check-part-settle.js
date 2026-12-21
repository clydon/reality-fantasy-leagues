// Dev-only check (release 1.1; lane 6 part 41, d465f850): a question on a part of a game ("Who wins the 1st half?") settles at the
// part's end and stays settled once the game is final. Before d465f850 no part game's final kept its plays (finals.ts partReads asked
// for settings.game's part alone, and cache.ts withCache dropped the provider's plays()), so at the final the question went back to
// "waiting", for good. On redesign-map-world.js's football week with Eagles at Jets in the 3rd quarter (Jets 10-7 at the half: riley
// picked the Jets' 1st half, alex the Eagles'), each answer read through the real route as its holder reads it (GET
// /api/sports/results), the finals kept by the hourly job's own code:
//   live      while the game's on, riley's 1st half right and alex's wrong (the live read)
//   final     the game played to its final as the hourly job keeps one (results-world.js playFinals: the scoreboard's read, then
//             saveFinals through the cached providers): its plays kept (sports_plays), the same two verdicts
//   no feed   the stand-in's play log for it emptied and its cache cleared: the same verdicts (read from the kept plays alone)
//   stuck     its kept plays deleted, as a final kept before d465f850 is (production's): riley's and alex's "waiting", what
//             scripts/backfill-part-plays.js finds and heals
//   recheck   then the hourly job's read again 25 hours after the keep (finals.ts RECHECK_MS), its box score unchanged: the plays
//             kept again and the verdicts back, so a final kept without its plays (before d465f850, or the plays' read failing once)
//             heals within the window
//   Bills at Chiefs, final 4 hours back when the world comes up: its plays kept and its 1st half settled for sam, riley (the Bills)
//   and alex (the Chiefs), one way for the two who picked alike.
//
//   BASE=http://localhost:3033 node scripts/dev-test/check-part-settle.js [--keep]
//
// Brings the world up itself (its stand-in ESPN lives in this process: the final is played on it) and takes it down after unless
// --keep (then `node scripts/dev-test/redesign-map-world.js down`). Needs the app at BASE (a dev server: the stand-in is read through
// the x-gys-sports header) and the local database; zt rows only (new-fixture's zt_nd couch: one check at a time on it). Never the real
// ESPN. Prints PASS/FAIL per step; its last line says whether a part's question stays settled.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const map = require("./redesign-map-world");
const rw = require("./results-world");
const { J, E } = require("./league-story-world");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const keep = process.argv.includes("--keep");
const HR = 3_600_000;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("check-part-settle runs on the local database only");

let failures = 0;
function check(ok, what, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== undefined ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const w = await map.up(pool, { quarter: 3, shown: ["alex", "riley", "sam"] }).catch(async (e) => {
    // A world half made is taken down as its own `down` takes it (its stand-in ESPN ends with this process).
    await pool.end();
    require("child_process").execFileSync(process.execPath, [path.join(__dirname, "redesign-map-world.js"), "down"], { cwd: ROOT, stdio: "inherit" });
    throw e;
  });
  try {
    const FB = map.FB;
    const { EJ, BK } = w.events;
    // The couch's part games (Make a game's part, kept as settings.gamePart: Start a game's way, the one PART_SQL now asks for too).
    const { rows: parts } = await pool.query("SELECT l.id, l.settings->'gamePart' AS part FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings ? 'gamePart'", [w.couch]);
    console.log(`(the couch's part games: ${parts.length})`);
    check(parts.length > 0, "the world's part games are made with settings.gamePart (Start a game's way)", parts.length);

    // Each person's 1st-half answer on a game, as the results read gives it: their pick on that game whose question is the 1st half.
    const h1 = async (who, event) => {
      const r = await (await w.call(who)).call("GET", `/api/sports/results?league=${encodeURIComponent(FB)}`);
      if (r.status !== 200) return { status: r.status, body: r.body };
      const found = (r.body.results ?? []).flatMap((x) => x.picks.filter((p) => p.event === event && /h1/.test(p.q)).map((p) => ({ ...p, game: x.name })));
      return found[0] ?? { none: (r.body.results ?? []).map((x) => `${x.name}: ${x.picks.map((p) => `${p.q}@${p.event}`).join(",")}`) };
    };
    const kept = async (event) => (await pool.query("SELECT count(*)::int AS n FROM sports_plays WHERE league = $1 AND event_id = $2", [FB, event])).rows[0].n;
    const ej = w.espn.events.find((x) => x.id === EJ);
    const both = async (step) => {
      const [riley, alex] = [await h1("riley", EJ), await h1("alex", EJ)];
      return { riley, alex, line: `${step}: riley ${riley.outcome ?? JSON.stringify(riley).slice(0, 200)} (${riley.mine === J ? "the Jets" : riley.mine}), alex ${alex.outcome ?? JSON.stringify(alex).slice(0, 200)} (${alex.mine === E ? "the Eagles" : alex.mine})` };
    };

    // Live: the half's over (Jets 10-7), the game on in the 3rd.
    let r = await both("live");
    console.log(`  ${r.line}`);
    check(r.riley.outcome === "right" && r.alex.outcome === "wrong", "live: Eagles at Jets' 1st half settled at the half (riley right, alex wrong)", r.line);

    // Final: the rest of the game (the Eagles level in the 4th, the Jets' field goal to win it 20-17), kept as the hourly job keeps it.
    const kick = Date.parse(ej.at);
    const more = [
      [4, E, "Field Goal Good", 17, 17],
      [4, J, "Field Goal Good", 20, 17],
    ];
    const plays = (ej.drives ?? []).slice();
    for (const [q, team, type, home, away] of more) {
      const i = plays.length;
      plays.push({ id: `${EJ}d${i}`, team: { id: team }, plays: [{ id: `${EJ}p${i}`, text: type, type: { text: type }, period: { number: q }, clock: { displayValue: i % 2 ? "2:47" : "9:12" }, homeScore: home, awayScore: away, wallclock: new Date(kick + (105 + 8 + i * 3) * 60_000).toISOString(), scoringPlay: true, start: { team: { id: team } } }] });
    }
    ej.drives = plays;
    const before = await kept(EJ);
    await rw.playFinals(pool, w, [[EJ, [20, 17], 5 * 60_000]]);
    const after = await kept(EJ);
    check(before === 0 && after === 1, "final: its plays kept at the final (sports_plays: none while on, one row after)", { before, after });
    r = await both("final");
    console.log(`  ${r.line}`);
    check(r.riley.outcome === "right" && r.alex.outcome === "wrong", "final: the 1st half still settled after the final", r.line);

    // No feed: the stand-in's play log gone and its cache cleared; the kept plays alone.
    const log = ej.drives;
    ej.drives = [];
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    r = await both("no feed");
    console.log(`  ${r.line}`);
    check(r.riley.outcome === "right" && r.alex.outcome === "wrong", "no feed: settled from the kept plays alone", r.line);

    // Stuck: a final kept without its plays (before d465f850).
    const row = (await pool.query("SELECT plays FROM sports_plays WHERE league = $1 AND event_id = $2", [FB, EJ])).rows[0];
    await pool.query("DELETE FROM sports_plays WHERE league = $1 AND event_id = $2", [FB, EJ]);
    r = await both("stuck");
    console.log(`  ${r.line}`);
    check(r.riley.outcome === "waiting" && r.alex.outcome === "waiting", "stuck: without its kept plays the 1st half is back to waiting (production's state before 1.1)", r.line);

    // Recheck: the hourly job's read again 25 hours after the keep, the box score unchanged and the plays served again.
    ej.drives = log;
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
    const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
    const f = await saveFinals({ providers: sportsProviders({ base: w.espn.url }), seasons: [w.game.seasonId], now: new Date(Date.now() + 25.5 * HR) });
    console.log(`  (the read again: ${f.saved} saved, ${f.corrected} corrected${f.errors.length ? `, errors ${f.errors.join("; ")}` : ""})`);
    const healed = await kept(EJ);
    r = await both("recheck");
    console.log(`  ${r.line}`);
    check(healed === 1, "recheck: the read again at 25 hours keeps the missing plays (box unchanged)", { kept: healed, corrected: f.corrected });
    check(r.riley.outcome === "right" && r.alex.outcome === "wrong", "recheck: the 1st half settled again", r.line);
    if (!healed && row) await pool.query("INSERT INTO sports_plays (provider, league, event_id, plays) VALUES ('espn', $1, $2, $3::jsonb) ON CONFLICT DO NOTHING", [FB, EJ, JSON.stringify(row.plays)]);

    // Bills at Chiefs: final when the world came up.
    const bk = { sam: await h1("sam", BK), riley: await h1("riley", BK), alex: await h1("alex", BK) };
    const bkLine = Object.entries(bk).map(([who, p]) => `${who} ${p.outcome ?? JSON.stringify(p).slice(0, 160)}`).join(", ");
    console.log(`  Bills at Chiefs' 1st half: ${bkLine}`);
    check((await kept(BK)) === 1, "Bills at Chiefs: its plays kept at its final");
    const settled = (o) => ["right", "wrong", "off"].includes(o);
    check(
      settled(bk.sam.outcome) && bk.sam.outcome === bk.riley.outcome && settled(bk.alex.outcome) && (bk.sam.outcome === "off" ? bk.alex.outcome === "off" : bk.alex.outcome !== bk.sam.outcome),
      "Bills at Chiefs: the 1st half settled at its final (sam and riley alike, alex the other way)",
      bkLine
    );
    if (w.notes?.length) console.log(`(the world's notes: ${w.notes.join(" | ")})`);
  } finally {
    await w.down({ keep });
    await pool.end();
  }
  console.log(failures ? `${failures} FAILED: a part's question doesn't stay settled` : "ALL PASS: a part's question settles at its end and stays settled after the final");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
