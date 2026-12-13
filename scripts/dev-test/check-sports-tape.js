// Dev-only check of E3's sports tape (sports-tape.js): the recorded season served as ESPN on a run's clock, read back with the app's
// own client, made into a slate on the local database the way the app makes one, its clock moved, a week's finals landing through
// the hourly job, and a checkpoint of it restored with the tape moved along. Prints PASS/FAIL.
//   served     32 teams named "ZT …", the season's calendar shifted (its year the year it's replayed in), a team's roster with
//              positions, a day of games: the week before final with box scores, the week to come still to play, no playoff game
//              listed before the regular season is over; a player traded midway on his old team before and his new one after
//   the slate  the app's addSlate on the run's league (its 18 weeks and the playoffs' four as 22 episodes) in the preseason, its
//              people filled from the league's teams' rosters before any game is linked (castFromEvents), the show given the run's slug
//   the clock  clockTo puts a week's first game where it's asked: the hourly job links its games at their times and its episode
//              airs at the first of them
//   finals     the clock past each game day in turn, the hourly job's sports part (refreshSportsEvents) after each: those days' games
//              final with lines, the week's last day still to play
//   checkpoint the season's rows with the league's games captured (run-checkpoint.js, sports roots) and restored later, the tape moved
//              by as much: rows and tape still in step
//
//   node scripts/dev-test/check-sports-tape.js [--port=3139] [--keep]
//
// Needs the recording (espn-snapshot.js record --season=2025), the local database; starts the stand-in if nothing answers on --port.
// Its rows: the show zt-tape-check (league football/zt-e2e-tape-check) and its people; removed at the end unless --keep (and before
// it runs). No app server, never the real ESPN.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const app = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const T = require("./sports-tape");
const CP = require("./run-checkpoint");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const PORT = Number(opt("port", T.PORT));
const KEEP = args.includes("--keep");
const LEAGUE = T.leagueOf("tape-check");
const SLUG = "zt-tape-check";
const HOUR = 3_600_000;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-sports-tape runs against a local database only");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})` : ""}`);
  if (!ok) failures++;
  return ok;
}

// A plain number as it is (negative yards too); a pair ("23/33", "3-10") its first or second.
const num = (x) => (/^-?\d+(\.\d+)?$/.test(String(x ?? "").trim()) ? Number(x) : Number(String(x ?? "0").split(/[/-]/)[0]) || 0);
const second = (x) => Number(String(x ?? "0").split(/[/-]/)[1]) || 0;
const RESTATE = {
  passing: (r, L) => ({ PYDS: num(r[L.YDS]), PTD: num(r[L.TD]), INT: num(r[L.INT]), CMP: num(r[L["C/ATT"]]), PATT: second(r[L["C/ATT"]]) }),
  rushing: (r, L) => ({ RATT: num(r[L.CAR]), RYDS: num(r[L.YDS]), RTD: num(r[L.TD]) }),
  receiving: (r, L) => ({ REC: num(r[L.REC]), RECYDS: num(r[L.YDS]), RECTD: num(r[L.TD]) }),
  kicking: (r, L) => ({ FGM: num(r[L.FG]), FGA: second(r[L.FG]), XPM: num(r[L.XP]), XPA: second(r[L.XP]) }),
};
/** A turnover's return touchdown, as ESPN types a scoring play: not allowed by the defense that gave it up (football.ts's rule). */
const TURNOVER_TD = /^(Interception Return Touchdown|Pass Interception Return|Fumble Return Touchdown|Sack Opp Fumble Recovery|Blocked Field Goal Touchdown|Blocked Field Goal)$/;
/**
 * Each game's lines (`[[eventId, lines]]`) against the tape: its box score's stats, and each defense's points allowed from its
 * scoring plays. { compared, games, wrong: [what], asked: [a rule question noticed] }.
 */
function scoringPath(tape, games) {
  let compared = 0;
  const wrong = [];
  const asked = [];
  for (const [id, lines] of games) {
    const e = tape.events.find((x) => x.id === id);
    if (!e) continue;
    for (const b of Object.values(e.box ?? {}))
      for (const tb of b.tables ?? []) {
        const f = RESTATE[tb.name];
        if (!f) continue;
        const L = Object.fromEntries(tb.labels.map((l, i) => [l, i]));
        for (const r of tb.rows) {
          const got = lines[r.id] ?? {};
          for (const [stat, v] of Object.entries(f(r.stats, L))) {
            compared++;
            if ((got[stat] ?? 0) !== v) wrong.push(`${e.name} ${r.name} ${stat} ${got[stat] ?? 0}, box ${v}`);
          }
        }
      }
    // Points allowed: the other side's points less its turnovers' return touchdowns (6 each: the extra point after one counts), its
    // safeties (2) and its defensive two-point returns (2), from ESPN's scoring plays and, for a two-point return it doesn't list,
    // the play's own words. A fumble recovered for a touchdown by the side that had the ball, and a kick recovered in the end zone
    // by the side receiving it, are allowed (an offense's score, a return).
    const s = T.summaryOf(tape, e.id);
    const notAllowed = { [e.home]: 0, [e.away]: 0 };
    const plays = new Map((s?.drives?.previous ?? []).flatMap((d) => d.plays ?? []).map((p) => [String(p.id), p]));
    const counted = new Set();
    for (const p of s?.scoringPlays ?? []) {
      const team = String(p.team?.id ?? "");
      if (!(team in notAllowed)) continue;
      const type = p.type?.text ?? "";
      const text = p.text ?? "";
      const offense = String(plays.get(String(p.id))?.start?.team?.id ?? "");
      const ownBall = /Fumble Return|Sack Opp Fumble/.test(type) && offense === team;
      if (TURNOVER_TD.test(type) && !ownBall && !/Recovered (Kickoff|Punt) in End Zone/.test(text)) notAllowed[team] += 6;
      if (type === "Safety") notAllowed[team] += 2;
      if (/Defensive PAT Conversion/.test(text)) {
        notAllowed[team] += 2;
        counted.add(String(p.id));
      }
      if (type === "Blocked Punt Touchdown") asked.push(`${e.name}: a blocked punt returned for a touchdown counts against the other defense's points allowed (a blocked field goal's doesn't)`);
    }
    for (const [id, p] of plays) {
      if (counted.has(id) || !/DEFENSIVE TWO-POINT ATTEMPT.*ATTEMPT SUCCEEDS/i.test(p.text ?? "")) continue;
      const offense = String(p.start?.team?.id ?? "");
      const d = offense === e.home ? e.away : offense === e.away ? e.home : null;
      if (d) notAllowed[d] += 2;
    }
    const [hs, as] = e.score;
    for (const [side, other, them] of [[e.home, e.away, as], [e.away, e.home, hs]]) {
      const want = them - notAllowed[other];
      const got = lines[`def:${side}`]?.PA ?? 0;
      compared++;
      if (got !== want) wrong.push(`${e.name} def:${side} PA ${got}, want ${want} (${them} scored, ${notAllowed[other]} not allowed)`);
    }
  }
  return { compared, games: games.length, wrong, asked };
}

/** The check's rows gone: its show (and so its season), the league's games and cache. */
async function down(pool) {
  await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = $1", [SLUG]);
  await pool.query("DELETE FROM shows WHERE slug = $1 OR sports_league = $2", [SLUG, `espn:${LEAGUE}`]);
  for (const t of ["sports_events", "team_follows", "sports_shown", "sports_places", "sports_watching", "sports_recordings", "sports_plays", "sports_laps"])
    await pool.query(`DELETE FROM ${t} WHERE league = $1`, [LEAGUE]);
  await T.forget(pool, LEAGUE);
}

(async () => {
  const { pool } = app("../../src/lib/server/db.ts");
  const { sportsProviders } = app("../../src/lib/server/sports/index.ts");
  const { espn } = app("../../src/lib/server/sports/espn.ts");
  const { addSlate } = app("../../src/lib/server/sports/find.ts");
  const { castFromEvents } = app("../../src/lib/server/sports/cast.ts");
  const { refreshSportsEvents } = app("../../src/lib/server/sports/matchup.ts");
  try {
    await down(pool);
    const url = await T.ensure(PORT);
    T.register(LEAGUE);
    const tape = T.read();
    const weeks = T.weeksOf(tape);
    const w = (n) => weeks.find((x) => x.n === n);
    // ---- Served: a day before Week 3's first game ----
    await T.clockTo(pool, LEAGUE, w(3).first, 24 * HOUR);
    const p = espn(url);
    const teams = await p.teams(LEAGUE);
    check(teams?.teams?.length === 32 && /^ZT /.test(teams?.name?.name ?? teams?.name ?? ""), `32 teams in a league named ZT … (${teams?.teams?.length}, ${JSON.stringify(teams?.name)})`);
    const cal = await p.calendar(LEAGUE);
    const w3 = cal?.weeks?.find((x) => x.label === "Week 3");
    const off = w3 ? Date.parse(w3.from) - Date.now() : NaN;
    check(!!w3 && off < 3 * 24 * HOUR && off > -3 * 24 * HOUR, `the calendar shifted: Week 3 starts about now (${w3?.from}, ${Math.round(off / HOUR)} h off)`);
    check(cal?.season === new Date().getUTCFullYear() || cal?.season === new Date().getUTCFullYear() - 1, `its season the year it's replayed in (${cal?.season})`);
    const roster = await p.roster(LEAGUE, teams.teams[0].id);
    check(roster.length > 30 && roster.every((x) => x.name) && roster.filter((x) => x.position).length > roster.length * 0.9, `a roster with positions (${roster.length}: ${roster.slice(0, 3).map((x) => `${x.name} ${x.position}`).join("; ")})`);
    const day = (ms) => T.eastDay(ms + T.shiftOf(LEAGUE));
    const sun2 = w(2).days.find((d) => d.games !== 0 && new Date(d.first).getUTCDay() === 0) ?? w(2).days[1];
    const before = await p.eventsOn(LEAGUE, day(sun2.first));
    check(before.length > 5 && before.every((e) => e.state === "post"), `Week 2's Sunday all final (${before.length} games, ${[...new Set(before.map((e) => e.state))]})`);
    const fin = before[0];
    const g = await p.game(LEAGUE, fin.id);
    const lines = g ? Object.keys(g.lines ?? g.people ?? g) : [];
    check(!!g && lines.length > 0, `a final's box score read (${fin.name}: ${lines.length} keys)`);
    const coming = await p.eventsOn(LEAGUE, day(w(3).days[1].first));
    check(coming.length > 5 && coming.every((e) => e.state === "pre"), `Week 3's Sunday still to play (${coming.length} games, ${[...new Set(coming.map((e) => e.state))]})`);
    const wc = await p.eventsOn(LEAGUE, day(w(19).first));
    check(wc.length === 0, `no Wild Card game listed before the regular season is over (${wc.length})`);
    // A player traded midway: his team before his first game for the new one, and after.
    const [mover, h] = [...tape.played].find(([, x]) => new Set(x.map((y) => y.team)).size > 1 && x[0].at > Date.parse(tape.events[40].at)) ?? [];
    if (mover) {
      const moved = h.find((x) => x.team !== h[0].team);
      const on = async (at) => {
        await T.clockTo(pool, LEAGUE, at, 0);
        for (const t of [h[0].team, moved.team]) if ((await espn(url).roster(LEAGUE, t)).some((x) => x.id === mover)) return t;
        return null;
      };
      const was = await on(moved.at - HOUR);
      const now = await on(moved.at + T.GAME_MS + HOUR);
      check(was === h.filter((x) => x.at < moved.at).at(-1).team && now === moved.team, `${tape.people.get(mover)?.name} on his old team before his move and his new one after (${was} then ${now})`);
    } else check(false, "a player who changed teams midway is on the tape");

    // ---- The slate on the database, as the app makes one: in the preseason, 11 days before Week 1 (BACKLOG 469 f: past the 8 days a
    // slate links its games ahead, so its people come from the league's teams) ----
    await T.clockTo(pool, LEAGUE, w(1).first, 11 * 24 * HOUR);
    const providers = sportsProviders({ base: url, prefix: T.CACHE_PREFIX });
    const added = await addSlate(null, { league: LEAGUE, slate: {} }, { providers, cast: false });
    check(added.episodes === 22 && added.regularThrough === 18, `the slate: ${added.episodes} episodes, the regular season through ${added.regularThrough} (${added.name})`);
    await pool.query("UPDATE shows SET slug = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [added.seasonId, SLUG]);
    const { rows: linked } = await pool.query("SELECT count(*)::int AS n FROM season_events WHERE season_id = $1", [added.seasonId]);
    check(linked[0].n === 0, `in the preseason no game is linked yet (${linked[0].n})`);
    const cast = await castFromEvents(added.seasonId, { providers, held: true });
    const { rows: ppl } = await pool.query("SELECT count(*)::int AS n, count(*) FILTER (WHERE name ILIKE '%defense%' OR name ILIKE '%D/ST%')::int AS d FROM season_cast WHERE season_id = $1", [added.seasonId]);
    check(ppl[0].n > 1500, `its people filled from the rosters (${ppl[0].n}, ${ppl[0].d} team defenses; ${cast.filled} filled${cast.message ? `: ${cast.message}` : ""})`);
    const airOf = async (n) => (await pool.query("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [added.seasonId, n])).rows[0]?.air_at;
    const a1 = await airOf(1);
    // No game linked yet: the episode airs at its first day's start in the East (slate.ts airOf), on or before its first game.
    const kick1 = Date.now() + 11 * 24 * HOUR;
    check(!!a1 && a1.getTime() <= kick1 + HOUR && kick1 - a1.getTime() < 3 * 24 * HOUR, `Week 1 airs at its first day, before its first game in 11 days (${a1?.toISOString()})`);

    // ---- The clock: Week 4's first game in 12 hours ----
    await T.clockTo(pool, LEAGUE, w(4).first, 12 * HOUR);
    const providers0 = sportsProviders({ base: url, prefix: T.CACHE_PREFIX });
    await refreshSportsEvents({ providers: providers0, now: new Date(), only: [added.seasonId] });
    const a4 = await airOf(4);
    const window4 = Date.parse(w(4).from) + T.shiftOf(LEAGUE);
    const { rows: ev4 } = await pool.query("SELECT min(starts_at) AS s, count(*)::int AS n FROM season_events WHERE season_id = $1 AND episode = 4", [added.seasonId]);
    check(!!a4 && Math.abs(a4.getTime() - (Date.now() + 12 * HOUR)) < 60_000, `clockTo: Week 4 airs in 12 hours, at its first game, once the job links its games (${a4?.toISOString()}; its week's window ${new Date(window4).toISOString()})`);
    check(!!ev4[0].s && Math.abs(ev4[0].s.getTime() - (Date.now() + 12 * HOUR)) < 60_000 && ev4[0].n === w(4).games.length, `its ${ev4[0].n} games linked, the first in 12 hours (${ev4[0].s?.toISOString()})`);

    // ---- Finals: each of Week 4's game days but its last, the hourly job after each ----
    const played = w(4).days.slice(0, -1);
    let job = null;
    for (const d of played) {
      await T.clockTo(pool, LEAGUE, d.end + HOUR, 0);
      job = await refreshSportsEvents({ providers, now: new Date(), only: [added.seasonId] });
    }
    const due = w(4).games.filter((g) => played.some((d) => T.eastDay(Date.parse(g.at)) === d.day)).length;
    const { rows: f } = await pool.query(
      `SELECT count(*) FILTER (WHERE f.final)::int AS final, count(*) FILTER (WHERE f.lines IS NOT NULL)::int AS lined, count(*)::int AS n FROM season_events e
         JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id WHERE e.season_id = $1 AND e.episode = 4`,
      [added.seasonId]
    );
    check(f[0].final === due && f[0].lined === due, `Week 4's games through its last day but one final with lines (${f[0].final} final, ${f[0].lined} with lines; ${due} played of ${w(4).games.length}; ${job.errors.length} errors${job.errors.length ? `: ${job.errors[0]}` : ""})`);

    // ---- The scoring path: each line the app kept, against the tape's own box score ----
    // Restated apart from the app's reader (final.ts storedGame: a final's lines from the game's plays, the box score its
    // correction): each player's passing, rushing, receiving and kicking from ESPN's box tables, and each defense's points allowed
    // by the rule football.ts states (Yahoo's: the other side's points, but not a safety or a turnover's return touchdown) from
    // ESPN's own list of the game's scoring plays. Kept here: the week's finals as the hourly job stored them; below, every game
    // on the tape through the app's reader alone.
    const { rows: kept } = await pool.query("SELECT event_id, lines FROM sports_events WHERE league = $1 AND final AND lines IS NOT NULL", [LEAGUE]);
    const week4 = scoringPath(tape, kept.map((k) => [k.event_id, k.lines]));
    check(week4.compared > 300 && week4.wrong.length === 0, `the scoring path, stored: ${week4.compared} stats in ${kept.length} finals' lines agree with the tape${week4.wrong.length ? `; ${week4.wrong.length} don't: ${week4.wrong.slice(0, 4).join("; ")}` : ""}`);
    const { storedGame } = app("../../src/lib/sports/final.ts");
    const { sportOf } = app("../../src/lib/sports/index.ts");
    const sport = sportOf(tape.league);
    const all = scoringPath(tape, tape.events.filter((e) => e.box).map((e) => [e.id, storedGame(sport, T.summaryOf(tape, e.id))?.lines ?? {}]));
    check(all.wrong.length === 0, `the scoring path, every game: ${all.compared} stats in ${all.games} games' lines agree with the tape${all.wrong.length ? `; ${all.wrong.length} don't: ${all.wrong.slice(0, 5).join("; ")}` : ""}`);
    if (all.asked.length) console.log(`      (a rule to ask about, not a failure: ${all.asked.join("; ")})`);

    // ---- A checkpoint, restored as if an hour later: rows and tape still in step ----
    const a4then = await airOf(4);
    const roots = CP.rootsOf({ showSlug: SLUG, sportsLeague: LEAGUE });
    const snap = await CP.capture(pool, roots);
    const sportsRows = (snap.tables.sports_events ?? []).length;
    check(sportsRows >= w(4).games.length, `the checkpoint holds the league's games (${sportsRows} sports_events rows, ${Object.keys(snap.tables).length} tables)`);
    // (taken "an hour ago": the restore moves every time an hour on, as it would after an hour; the tape moves as much.)
    snap.takenAt = new Date(Date.parse(snap.takenAt) - HOUR).toISOString();
    const shiftBefore = T.shiftOf(LEAGUE);
    const done = await CP.restore(pool, snap, { roots });
    T.moveBy(LEAGUE, done.shiftedMs);
    await T.forget(pool, LEAGUE);
    const a4again = await airOf(4);
    const step = (a, shift) => Date.parse(w(4).from) + shift - a.getTime();
    check(Math.abs(done.shiftedMs - HOUR) < 60_000 && T.shiftOf(LEAGUE) - shiftBefore === done.shiftedMs, `restored as if an hour on: the tape moved by as much (${Math.round(done.shiftedMs / 60000)} min)`);
    check(Math.abs(a4again.getTime() - a4then.getTime() - done.shiftedMs) < 60_000 && Math.abs(step(a4again, T.shiftOf(LEAGUE)) - step(a4then, shiftBefore)) < 60_000, `the season's times moved with it, in step with the tape (${Math.round((a4again - a4then) / 60000)} min)`);
    const { rows: f2 } = await pool.query("SELECT count(*) FILTER (WHERE final)::int AS final FROM sports_events WHERE league = $1", [LEAGUE]);
    check(f2[0].final === f[0].final + (await pool.query("SELECT count(*) FILTER (WHERE final)::int AS n FROM sports_events WHERE league = $1 AND event_id NOT IN (SELECT event_id FROM season_events WHERE season_id = $2 AND episode = 4)", [LEAGUE, added.seasonId])).rows[0].n, `the finals are still there (${f2[0].final})`);
  } catch (e) {
    check(false, "the check ran to the end", e.stack || e.message);
  } finally {
    if (!KEEP) {
      await down(pool);
      T.drop(LEAGUE);
    }
    await pool.end();
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exitCode = failures ? 1 : 0;
})();
