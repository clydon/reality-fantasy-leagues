// Dev-only check of picking by the numbers (docs/PLAN-player-stats.md), on the real routes: Phase 1's reads, then (as the screens
// land) their screens at a phone's width. On new-fixture.js's couch ("ZT Survivor 51": results through Episode 5, sam behind at 3)
// and the real NFL's public numbers (ESPN's, through the app's cache: nobody's account):
//   the show   GET /api/seasons/<id>/stats's table: the show's own chips (Tribal Council led by "Survived votes", fewest first), the cast
//              as rows at alex's mark, "Through Ep 5"; sam's at his, "Through Ep 3, as far as you've watched", never more than alex's
//   a league   GET /api/sports/league/players: the sport's chips, every player's season, held (no numbers, saying why) for a viewer
//              hiding a game that began after the numbers were read; one player's games, oldest first, held from a hidden game on
//
//   node scripts/dev-test/check-player-stats.js [--keep] [--league=football/nfl]
// Needs the dev server (BASE, e.g. http://localhost:3013) running this checkout and the local database; ESPN reachable (or the
// cache warm). Brings new-fixture's couch up and takes it down after (--keep leaves it). Never beside another check on that couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const KEEP = args.includes("--keep");
const LEAGUE = arg("league", "football/nfl");

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const f = await fixture.up(pool);
  try {
    console.log(`[player-stats] ${BASE}`);
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const sam = await api({ user: fixture.username("sam"), pass: fixture.PASSWORD });

    // The show.
    const a = await alex.call("GET", `/api/seasons/${f.seasonId}/stats`);
    ok(a.status === 200 && a.body.table, "the season's stats carry the table", `status ${a.status}`);
    const t = a.body.table;
    ok(t.rows.length === a.body.cast.length && t.rows.length > 0, "a row for each of the cast", `${t.rows.length}`);
    ok(t.through === "Through Ep 5", "alex: through Episode 5", t.through);
    const tribal = t.chips.find((c) => /tribal/i.test(c.label));
    ok(!!tribal, "a chip for the vote, in the show's own name", t.chips.map((c) => c.label).join(", "));
    ok(tribal?.cols[0]?.short === "Survived votes" && tribal?.cols[0]?.better === "lower", "led by Survived votes, fewest first", tribal?.cols.map((c) => c.short).join(", "));
    ok(!t.chips.some((c) => c.cols.some((x) => x.of.points)), "no game's points on the show's own table");
    ok(t.rows.every((r) => r.games >= 0 && r.games <= 5), "episodes in counted to the mark");
    const s = await sam.call("GET", `/api/seasons/${f.seasonId}/stats`);
    ok(s.body.table?.through === "Through Ep 3, as far as you've watched", "sam: through his mark, and says so", s.body.table?.through);
    const total = (tb) => tb.rows.reduce((n, r) => n + Object.entries(r.stats).filter(([k]) => k !== "GP" && k !== "points").reduce((m, [, v]) => m + v, 0), 0);
    ok(total(s.body.table) <= total(t), "sam's counts never more than alex's", `${total(s.body.table)} vs ${total(t)}`);
    ok(s.body.table.rows.every((r) => r.games <= 3), "sam: nobody counted past Episode 3");

    // A league.
    const anon = { call: (m, u) => fetch(BASE + u).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) })) };
    const l = await anon.call("GET", `/api/sports/league/players?league=${LEAGUE}`);
    ok(l.status === 200 && l.body.rows.length > 100, "a league's players, open signed out", `${l.status} ${l.body?.rows?.length} rows`);
    ok(l.body.chips.length >= 3 && l.body.chips.every((c) => c.cols.length), "the sport's chips", l.body.chips.map((c) => c.label).join(", "));
    ok(!l.body.held && !!l.body.at && !!l.body.source, "nothing held for someone hiding nothing", `${l.body.at} ${l.body.source}`);
    const before = new Date(Date.parse(l.body.at) - 3600_000).toISOString();
    const h = await anon.call("GET", `/api/sports/league/players?league=${LEAGUE}&hide=${encodeURIComponent(before)}`);
    ok(!!h.body.held?.line, "held for a game that began before the numbers were read", h.body.held?.line);
    ok(h.body.rows.every((r) => Object.keys(r.stats).every((k) => k === "GP" || !h.body.at || Date.parse(h.body.at) <= Date.parse(before))), "held: no numbers newer than the hidden game");
    const after = new Date(Date.parse(l.body.at) + 3600_000).toISOString();
    const n = await anon.call("GET", `/api/sports/league/players?league=${LEAGUE}&hide=${encodeURIComponent(after)}`);
    ok(!n.body.held, "a hidden game that began after the numbers were read holds nothing back");
    const top = [...l.body.rows].sort((x, y) => (y.games ? y.stats.RECYDS ?? y.stats.PTS ?? 0 : 0) - (x.games ? x.stats.RECYDS ?? x.stats.PTS ?? 0 : 0))[0];
    const g = await anon.call("GET", `/api/sports/league/player?league=${LEAGUE}&athlete=${top.id}`);
    ok(g.status === 200 && g.body.games.length > 0, `${top.name}'s games`, `${g.body?.games?.length}`);
    ok(g.body.games.every((x, i, xs) => i === 0 || (xs[i - 1].at ?? "") <= (x.at ?? "")), "oldest first");
    const last = g.body.games[g.body.games.length - 1];
    const cut = await anon.call("GET", `/api/sports/league/player?league=${LEAGUE}&athlete=${top.id}&hide=${encodeURIComponent(last.at)}`);
    ok(cut.body.held && !cut.body.games.some((x) => x.event === last.event), "a held game's line left out, and said");
  } finally {
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(failed ? `[player-stats] ${failed} failed` : "[player-stats] all ok");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
