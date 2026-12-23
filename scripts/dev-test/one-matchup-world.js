// Dev-only: more games on one matchup, added to redesign-map-world.js's football week while it's up (its world.json, its stand-in ESPN), so every
// kind a couch can play on one game has a page to look at before, during and after (docs/design-round/one-matchup-spec.md; BACKLOG 703). On
// Bills at Chiefs (final), Eagles at Jets (on) and Cowboys at Giants (to come), each made as if before kickoff through the real routes (the
// stored start moved an hour ahead meanwhile, a kept final set aside: real-game-world.js):
//   pickem<EV>   the gallery's Pick'em on the game added as a season of its own, with no last game named: how Start a game makes it from the
//                game's own page (the reader's "Before each of their games", "Your season", "Game 1")
//   ou<EV>       Over / under       margin<EV>  Winner and margin       parlay<EV>  Same-game parlay
// riley, jordan and sam join each and pick; alex picks on the first two games and owes a pick on Cowboys at Giants. casey plays none.
//
//   node scripts/dev-test/one-matchup-world.js add [--world=.ui-atlas/redesign-map/world.json] [--on=BK,EJ,CG] [--kinds=pickem,ou,margin,parlay]
//
//   node scripts/dev-test/one-matchup-world.js record      nine weeks of the couch's picks before this one, each game final (Help me choose's
//                "Your couch on who wins": alex 6 of 9, riley 5, jordan 3, sam 7), straight into the rows, as nobody can pick the past;
//                `record-down` takes them out
//
// Writes the games' ids into world.json (sports-types-shots.js's page-<key>). redesign-map-world.js down takes them with the rest: every row
// is on its stand-in league and its zt_nd couch. A local database only. Needs the app at BASE.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const Ways = require("./game-ways");
const { api: signIn } = require("./browser");
const { moveStart, setKeptAside } = require("./real-game-world");
const { sportSpec, SPORT_BASES } = require("../../src/lib/game/start-gallery/sports.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("one-matchup-world runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const FILE = arg("world", ".ui-atlas/redesign-map/world.json");
const LEAGUE = arg("league", "football/zt-scf");
const BASES = { pickem: "sp-pickem-team", ou: "sp-ou", margin: "sp-margin", parlay: "sp-parlay" };
const said = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 240)}`;

/** Past weeks' picks on the couch's week-by-week Pick'em, and their finals: `on` puts them in, else out. */
async function record(w, on) {
  const pool = new Pool({ connectionString: DB });
  const { leagueId, seasonId } = w.games.week;
  try {
    await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND episode <= 9", [leagueId]);
    for (const t of ["season_events", "sports_events"]) await pool.query(`DELETE FROM ${t} WHERE league = $1 AND event_id LIKE 'ztrec%'`, [LEAGUE]);
    if (!on) return console.log("record out");
    const { rows: seats } = await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [leagueId]);
    const right = { alex: "110110110", riley: "101010101", jordan: "001001001", sam: "111011101" };
    for (let n = 1; n <= 9; n++) {
      const event = `ztrec${n}`;
      const teams = JSON.stringify([{ id: "9302", name: "Dallas Cowboys", score: 24, winner: true, home: true }, { id: "9303", name: "New York Giants", score: 17, winner: false, home: false }]);
      await pool.query("INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, teams, final) VALUES ('espn', $1, $2, 'ZT past', now() - ($3 || ' days')::interval, 'post', $4, true)", [LEAGUE, event, String(80 - n * 7), teams]);
      await pool.query("INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at, teams) VALUES ($1, $2, 'espn', $3, $4, 'ZT past', now() - ($5 || ' days')::interval, $6)", [seasonId, n, LEAGUE, event, String(80 - n * 7), teams]);
      for (const s of seats) {
        const r = right[s.username.replace("zt_nd_", "")];
        if (r) await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, 'winner', $3, $4)", [leagueId, s.player_id, n, JSON.stringify({ [event]: r[n - 1] === "1" ? "9302" : "9303" })]);
      }
    }
    console.log("record in");
  } finally {
    await pool.end();
  }
}

(async () => {
  if (/^record/.test(process.argv[2] ?? "")) return record(JSON.parse(fs.readFileSync(FILE, "utf8")), process.argv[2] === "record");
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: DB });
  const notes = [];
  const callers = {};
  const as = async (who) => (callers[who] ??= await signIn({ user: w.people[who], pass: w.password, headers: w.headers }));
  const alex = await as("alex");
  try {
    for (const on of arg("on", "BK,EJ,CG").split(",")) {
      const event = w.events[on];
      const { rows: ev } = await pool.query("SELECT season_id, episode, starts_at FROM season_events WHERE league = $1 AND event_id = $2 ORDER BY season_id", [LEAGUE, event]);
      if (!ev.length) { notes.push(`${on}: nobody plays ${event}`); continue; }
      const { rows: se } = await pool.query("SELECT teams FROM sports_events WHERE league = $1 AND event_id = $2", [LEAGUE, event]);
      const teams = (se[0]?.teams ?? []).map((t) => String(t.id));
      const home = String((se[0]?.teams ?? []).find((t) => t.home)?.id ?? teams[0]);
      const away = teams.find((t) => t !== home);
      const kick = ev[0].starts_at;
      const restore = await setKeptAside(pool, LEAGUE, event);
      await moveStart(pool, LEAGUE, event, new Date(Date.now() + 3600_000));
      try {
        // The game as a season of its own (Add this game), as a person starting one from the game's page has it.
        let own = null;
        if (!own) {
          const a = await alex.call("POST", "/api/sports/add", { league: LEAGUE, team: home, games: [event] });
          own = a.status === 200 ? a.body.seasonId : null;
          if (!own) { notes.push(`${on}: not added as its own season: ${said(a)}`); continue; }
        }
        await moveStart(pool, LEAGUE, event, new Date(Date.now() + 3600_000));
        // A game already played leaves its season over: airing while the couch makes its games, as it was before kickoff.
        const { rowCount: over } = await pool.query("UPDATE show_seasons SET status = 'airing' WHERE id = $1 AND status = 'completed'", [own]);
        for (const kind of arg("kinds", "pickem,ou,margin,parlay").split(",")) {
          const spec = sportSpec(BASES[kind], "football/nfl", kind === "pickem" ? { from: 1, to: null } : { from: 1, to: 1 });
          const r = await alex.call("POST", `/api/seasons/${own}/start?couch=${w.couch}`, { spec, name: SPORT_BASES.find((b) => b.id === BASES[kind]).name, tell: false, another: true, made: { how: "gallery", base: BASES[kind] } });
          if (r.status !== 200) { notes.push(`${kind}${on} didn't start: ${said(r)}`); continue; }
          const { leagueId } = r.body;
          w.games[`${kind}${on}`] = { leagueId, seasonId: own, name: r.body.name ?? kind, event };
          const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
          const url = `/api/seasons/${own}/answers?league=${leagueId}`;
          for (const [i, who] of ["riley", "jordan", "sam", "alex"].entries()) {
            const me = await as(who);
            if (who !== "alex") {
              const j = await Ways.join(me, { code: rows[0].join_code });
              if (j.status !== 200) { notes.push(`${who} didn't join ${kind}${on}: ${said(j)}`); continue; }
            }
            // His move, and jordan's: in it with no pick yet (who's in and hasn't picked).
            if (on === "CG" && (who === "alex" || who === "jordan")) continue;
            const qs = (await me.call("GET", url)).body.questions ?? [];
            const answers = {};
            for (const q of qs) {
              if (q.answer === "side") answers[q.id] = i % 2 ? home : away;
              else if (q.answer === "overUnder") answers[q.id] = i % 3 ? "over" : "under";
              else if (q.answer === "person") answers[q.id] = q.faces?.[i % Math.max(1, q.faces.length)]?.id;
              else if (q.answer === "number") answers[q.id] = 3 + i * 4;
            }
            const a = await me.call("POST", url, { answers });
            if (a.status !== 200) notes.push(`${who}'s ${kind}${on}: ${qs.map((q) => `${q.id}:${q.status}`).join(",")} ${said(a)}`);
          }
        }
        if (over) await pool.query("UPDATE show_seasons SET status = 'completed' WHERE id = $1", [own]);
      } finally {
        await moveStart(pool, LEAGUE, event, kick);
        await restore();
      }
    }
  } finally {
    await pool.end();
  }
  fs.writeFileSync(FILE, JSON.stringify(w, null, 2));
  console.log(JSON.stringify({ games: Object.keys(w.games), notes }, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
