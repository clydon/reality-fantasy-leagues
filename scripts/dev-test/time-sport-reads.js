// Dev-only: how long a sport season's reads take on the server's code, on a real recorded NFL season (nfl-slate-fixture.js: 272 games, about
// 2,550 people), and what they cost again when one game's row is written, as it is while that game's on (the user, 2026-12-21: a week's
// picks "took awhile to load in" during a live game; the live server is about 10 times slower than this PC).
//   cold      the first read of the process
//   warm      the same read again, nothing changed
//   written   one game's row touched (sports_events.updated_at), then read: only that game should be read again
//   the same  after each kind of write (a score, a corrected final, a game moved or taken off, a player's position), the read says what a
//             read of the whole season says
//   profile   with --profile: the functions the written read spends its time in (V8's own profiler)
//   memory    with --memory (and node's --expose-gc): what the process keeps of the season once a week's picks have been read, in MB
//
//   node scripts/dev-test/time-sport-reads.js [--week=9] [--from=1] [--runs=5] [--profile] [--memory] [--keep]
// --from: the weeks from there played before it's timed (their finals and box scores kept, as a season under way has them).
//
// Needs the local database and the NFL recording (see nfl-slate-fixture.js); no app server, no browser, never the real ESPN.
const fx = require("./nfl-slate-fixture");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WEEK = Number(opt("week", "9"));
const RUNS = Number(opt("runs", "5"));
const FROM = Number(opt("from", String(WEEK)));
const ms = (a) => a.map((x) => x.toFixed(0)).join(", ");

(async () => {
  const weeks = fx.weeksOf(fx.recording().input);
  const week = weeks.find((w) => w.n === WEEK);
  const from = weeks.find((w) => w.n === FROM) ?? week;
  const w = await fx.up({ at: new Date(Date.parse(from.first) - 3600_000).toISOString() });
  try {
    const { pool } = fx.app("../../src/lib/server/db.ts");
    const { gameQuestions } = fx.app("../../src/lib/server/answers.ts");
    const { seasonGames } = fx.app("../../src/lib/server/season-games.ts");
    let g = await w.start("ann", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, tell: false });
    if (FROM < WEEK) {
      // The weeks before it played, each morning's job as production runs it, so the season holds their box scores.
      await w.days(new Date(Date.parse(week.first) - 3600_000).toISOString());
      g = await w.start("ann", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, another: true, tell: false });
    }
    const kept = (await pool.query("SELECT count(*)::int AS n, count(*) FILTER (WHERE f.lines IS NOT NULL)::int AS finals, pg_size_pretty(sum(length(f.lines::text))::bigint) AS size FROM season_events e JOIN sports_events f USING (provider, league, event_id) WHERE e.season_id = $1", [w.seasonId])).rows[0];
    console.log(`the season: ${kept.n} games, ${kept.finals} finals kept, ${kept.size} of box scores`);
    let queries = 0;
    const ask = pool.query.bind(pool);
    pool.query = (...a) => (queries++, ask(...a));
    const time = async (f) => {
      queries = 0;
      const t = performance.now();
      const cpu = process.cpuUsage();
      await f();
      const c = process.cpuUsage(cpu);
      return { ms: performance.now() - t, cpu: (c.user + c.system) / 1000, queries };
    };
    const touch = () => ask("UPDATE sports_events SET updated_at = clock_timestamp() WHERE league = $1 AND event_id = $2", [fx.LEAGUE, week.games[0].id]);
    const reads = {
      "a week's picks (answers)": () => gameQuestions(w.users.ann, w.seasonId, g.leagueId),
      ...(seasonGames ? { "the season's games": () => seasonGames(w.users.ann, w.seasonId) } : {}),
    };
    for (const [name, f] of Object.entries(reads)) {
      const cold = await time(f);
      const warm = [];
      for (let i = 0; i < RUNS; i++) warm.push(await time(f));
      const written = [];
      for (let i = 0; i < RUNS; i++) {
        await touch();
        written.push(await time(f));
      }
      console.log(`${name}: cold ${cold.ms.toFixed(0)} ms (${cold.queries} queries); warm ${ms(warm.map((x) => x.ms))} (cpu ${ms(warm.map((x) => x.cpu))}; ${warm[0].queries} queries); after a write ${ms(written.map((x) => x.ms))} (cpu ${ms(written.map((x) => x.cpu))}; ${written[0].queries} queries)`);
      if (args.includes("--profile")) {
        const { Session } = require("node:inspector/promises");
        const s = new Session();
        s.connect();
        await s.post("Profiler.enable");
        await s.post("Profiler.start");
        for (let i = 0; i < RUNS; i++) {
          if (!args.includes("--warm")) await touch();
          await f();
        }
        const { profile } = await s.post("Profiler.stop");
        const self = new Map();
        const step = (profile.endTime - profile.startTime) / profile.samples.length / 1000;
        const at = new Map(profile.nodes.map((n) => [n.id, n]));
        for (const id of profile.samples) {
          const n = at.get(id).callFrame;
          const k = `${n.functionName || "(anonymous)"} ${n.url.split(/[\\/]/).slice(-2).join("/")}:${n.lineNumber + 1}`;
          self.set(k, (self.get(k) ?? 0) + step / RUNS);
        }
        for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`      ${v.toFixed(1)} ms  ${k}`);
        s.disconnect();
      }
    }
    const { forgetSeasonRows, leagueGames } = fx.app("../../src/lib/server/sports/score.ts");
    if (args.includes("--memory")) {
      if (!global.gc) throw new Error("--memory needs node --expose-gc");
      const heap = () => (global.gc(), global.gc(), process.memoryUsage().heapUsed / 1048576);
      const read = async (id) => void (await gameQuestions(w.users.ann, w.seasonId, id));
      const second = await w.start("ann", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, another: true, tell: false });
      await read(g.leagueId);
      await read(second.leagueId);
      forgetSeasonRows();
      const none = heap();
      await read(g.leagueId);
      const one = heap();
      await read(second.leagueId);
      const two = heap();
      forgetSeasonRows();
      console.log(`memory: ${(one - none).toFixed(1)} MB kept for the season and one sheet on it (${((one - none) / Math.max(1, kept.finals)).toFixed(3)} a final), ${(two - one).toFixed(1)} more for a second; ${(heap() - none).toFixed(1)} left once it's let go`);
    }
    // The same answers as a read of the whole season, after each kind of write a game gets.
    const state = (await ask("SELECT state FROM leagues WHERE id = $1", [g.leagueId])).rows[0].state;
    // Each map by its keys: a week's games come from the database in whatever order they lie on disk, which a write changes.
    const byKey = (m) => [...m].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
    const said = async () => JSON.stringify(await leagueGames(state), (k, v) => (v instanceof Map ? byKey(v) : v instanceof Set ? [...v].sort() : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(byKey(Object.entries(v))) : v));
    const final = (await ask("SELECT f.event_id FROM season_events e JOIN sports_events f USING (provider, league, event_id) WHERE e.season_id = $1 AND f.lines IS NOT NULL ORDER BY e.episode LIMIT 1", [w.seasonId])).rows[0]?.event_id;
    const writes = {
      "a game under way moves its score": ["UPDATE sports_events SET state = 'in', teams = jsonb_set(teams, '{0,score}', '21'), updated_at = clock_timestamp() WHERE league = $1 AND event_id = $2", [fx.LEAGUE, week.games[1].id]],
      ...(final ? { "a final's box score is corrected": ["UPDATE sports_events SET lines = (SELECT jsonb_object_agg(k, v || '{\"PYDS\": 999}') FROM jsonb_each(lines) AS x(k, v)), lines_at = clock_timestamp() WHERE league = $1 AND event_id = $2", [fx.LEAGUE, final]] } : {}),
      "a game moves to another week": ["UPDATE season_events SET episode = episode + 1 WHERE season_id = $1 AND event_id = $2", [w.seasonId, week.games[2].id]],
      "a game is taken off": ["DELETE FROM season_events WHERE season_id = $1 AND event_id = $2", [w.seasonId, week.games[3].id]],
      "someone's position changes": ["UPDATE season_cast SET role = 'QB' WHERE id = (SELECT id FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL ORDER BY name LIMIT 1)", [w.seasonId]],
    };
    await said();
    let wrong = 0;
    for (const [what, [sql, params]] of Object.entries(writes)) {
      const { rowCount } = await ask(sql, params);
      queries = 0;
      const now = await said();
      const asked = queries;
      forgetSeasonRows();
      const whole = await said();
      const ok = rowCount > 0 && now === whole;
      if (!ok) for (let i = 0; i < Math.max(now.length, whole.length); i++) if (now[i] !== whole[i]) { console.log(`      kept:  ...${now.slice(Math.max(0, i - 80), i + 80)}\n      whole: ...${whole.slice(Math.max(0, i - 80), i + 80)}`); break; }
      if (!ok) wrong++;
      console.log(`${ok ? "PASS" : "FAIL"}  ${what}: the same as the whole season read again (${asked} queries, ${rowCount} row${rowCount === 1 ? "" : "s"} written)`);
    }
    if (wrong) process.exitCode = 1;
    pool.query = ask;
  } finally {
    await fx.finish(w, { keep: args.includes("--keep") });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
