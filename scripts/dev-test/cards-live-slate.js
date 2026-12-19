// BACKLOG 515's proof (docs/PLAN-settle-once.md step 3): Home through cards on an NFL Sunday, with several games being played at once.
// No card on a season used to be kept while a game on it was being played (cards.ts `live`), so every look made every card on that
// season again; this measures what a look at Home costs then, checks Home through cards against today's read, byte for byte, during
// the games, and checks the review of the CPU pass's findings 2, 3 and 5 on the same games.
//
// On nfl-slate-fixture.js (the recorded NFL season through the stand-in ESPN, never ESPN): zt-nfl-ann starts games on the slate from
// --week (9) as the wizard starts them (start-spec.ts startFromSpec, each base's spec as the gallery makes it on the NFL: sports.js
// sportSpec; pick'em, confidence, head-to-head pick'em, totals, pick a few, head-to-head points, season points, best ball and weekly
// high score start on a slate, --copies (2) of each; over/under, winner and margin and the betting pool are refused there and said),
// while the week is still to play; then the process clock goes to --at (by default 90 minutes after the week's Sunday's busiest
// kickoff: Week 9's seven 1 PM games being played), the stand-in answering as of then, and the daily job's sports part runs (the games'
// stored states say so). The live feed is the stand-in's (live-lines.ts setLiveBase). Home is GET /api/me/home's own handler, in this
// process (as profile-home.js and check-sports-ir.js call it), signed in as ann:
//   first     CARDS_HOME=on, the cards and kept marks of ann's games emptied first: the first look's CPU
//   warm      --looks (7) more: each one's CPU, the median, and how many cards a look made (home-cards.ts readHome's `made`, one more look)
//   today     CARDS_HOME off, --looks looks: today's read's CPU, for scale
//   kept      how many of ann's games have a card kept after the looks
//   shadow    CARDS_HOME=shadow, CARDS_SHADOW_EVERY=1, three looks: every `[cards] differs` line the route logs (paths and ids only)
// Then the checks: no difference; every game's card kept and a look making none (515); the Games tab's miss on the season (its card
// never kept: it reads the games being played) making the episodes read's part with it (finding 3) and no sheet (finding 2), and the
// hub's miss kept with its sheet said; and every held game shown (sports_shown: ann's season mark moves to everything, no game's version
// with it) making the next look say each kept sheet at the new mark (finding 5), still byte for byte.
// CPU is this process's (process.cpuUsage: the route and everything it awaits, the database driver included), so compare runs of this
// script with each other, not with a production build's. --out=<file> writes the numbers as JSON (a run on the code before a change
// and one after, compared). Exits 1 on a failed check, or when no game is being played at --at (the run would prove nothing).
//
//   node scripts/dev-test/cards-live-slate.js [--week=9] [--at=<ISO>] [--copies=2] [--looks=7] [--out=<file.json>] [--keep]
//
// Needs the local database (with migration 0480's versions on) and the NFL recording (see nfl-slate-fixture.js); no app server. Every
// fetch off this machine is refused while it runs. Its rows are the fixture's (--keep leaves them; the next run removes them first).
// Don't run it beside another check on nfl-slate-fixture.js: they share its people and slate.
const fx = require("./nfl-slate-fixture");
const fs = require("fs");

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const keep = process.argv.includes("--keep");
const WEEK = Number(arg("week", "9"));
const COPIES = Math.max(1, Number(arg("copies", "2")));
const LOOKS = Math.max(1, Number(arg("looks", "7")));
const OUT = arg("out", null);
const BASES = ["sp-pickem", "sp-confidence", "sp-h2h-pickem", "sp-ou", "sp-totals", "sp-margin", "sp-bank", "sp-pick-a-few", "sp-league", "sp-points", "sp-bestball", "sp-weeks"];
const FLAGS = ["CARDS_HOME", "CARDS_HUB", "CARDS_SPORTS", "CARDS_GAMES", "CARDS_EPISODES", "CARDS_PAGE", "CARDS_SHADOW_EVERY"];

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

(async () => {
  const week = fx.weeksOf(fx.recording().input).find((w) => w.n === WEEK);
  if (!week) throw new Error(`--week=${WEEK} isn't a regular-season week of the recording`);
  // The busiest kickoff on the week's days, and 90 minutes after it (GAME_MS is three and a half hours: all of them still on).
  const starts = new Map();
  for (const g of week.games) starts.set(g.at, (starts.get(g.at) ?? 0) + 1);
  const busiest = [...starts].sort((a, b) => b[1] - a[1])[0][0];
  const AT = arg("at", new Date(Date.parse(busiest) + 90 * 60_000).toISOString());

  // Never the real ESPN, nor anything else off this machine.
  const realFetch = globalThis.fetch;
  globalThis.fetch = (u, ...a) => {
    const host = new URL(typeof u === "string" ? u : (u.url ?? String(u))).hostname;
    if (!/^(127\.0\.0\.1|localhost|\[::1\])$/.test(host)) return Promise.reject(new Error(`zt: no fetch off this machine (${host})`));
    return realFetch(u, ...a);
  };
  const was = Object.fromEntries(FLAGS.map((k) => [k, process.env[k]]));
  for (const k of FLAGS) delete process.env[k];
  const w = await fx.up({ at: new Date(Date.parse(week.first) - 3600_000).toISOString() });
  const { setLiveBase } = fx.app("../../src/lib/server/sports/live-lines.ts");
  setLiveBase(w.espn.url);
  let failed = false;
  const out = { week: WEEK, at: AT, games: 0, refused: [], live: 0 };
  try {
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const gallery = require("../../src/lib/game/start-gallery/sports.json").bases;
    // A base's spec as the gallery makes it on the NFL (a standard game's from the sport's standards), on the slate from the week.
    const { sportSpec } = require("../../src/lib/game/start-gallery/sports.js");
    const leagues = [];
    for (const id of BASES) {
      const base = gallery.find((b) => b.id === id);
      const spec = base && sportSpec(base, "football/nfl", { from: WEEK, to: w.slate.episodes });
      for (let i = 0; i < COPIES && spec; i++) {
        try {
          const made = await startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec, name: `ZT ${base.name} ${i + 1}`, tell: false, another: i > 0 }, new Date());
          if (made?.leagueId && !made.already) leagues.push(made.leagueId);
        } catch (e) {
          out.refused.push(`${id}: ${String(e.message).slice(0, 80)}`);
          break;
        }
      }
    }
    out.games = leagues.length;
    console.log(`[live-slate] ${leagues.length} games started for ann on Week ${WEEK}${out.refused.length ? `; refused: ${out.refused.join("; ")}` : ""}`);

    // The Sunday: the clock on, the stand-in answering as of then, the daily job's sports part run.
    w.advance(AT);
    await w.daily();
    const { rows: on } = await w.pool.query(
      `SELECT count(*) FILTER (WHERE f.state = 'in')::int AS live, count(*) FILTER (WHERE f.final)::int AS final FROM season_events e
         JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id WHERE e.season_id = $1 AND e.episode = $2`,
      [w.seasonId, WEEK]
    );
    out.live = on[0].live;
    console.log(`[live-slate] at ${AT}: ${on[0].live} games being played, ${on[0].final} final`);
    if (!on[0].live) throw new Error("no game is being played at --at: the run would prove nothing");

    const { auth } = fx.app("../../src/lib/auth.ts");
    const { GET } = fx.app("../../src/app/api/me/home/route.ts");
    const { readHome } = fx.app("../../src/lib/server/home-cards.ts");
    const signed = await auth.api.signInUsername({ body: { username: "zt_nfl_ann", password: fx.PASSWORD }, asResponse: true });
    const cookie = [...(signed.headers.getSetCookie?.() ?? [signed.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0]), "gys_theme=night", "gys_tour=off"].join("; ");
    const look = async () => {
      const c0 = process.cpuUsage();
      const res = await GET(new Request("http://localhost/api/me/home?tz=America%2FNew_York", { headers: { cookie } }));
      const body = await res.json();
      const c = process.cpuUsage(c0);
      if (res.status !== 200) throw new Error(`Home answered ${res.status}`);
      return { ms: Math.round((c.user + c.system) / 1000), body };
    };
    const setHome = (v) => (v ? (process.env.CARDS_HOME = v) : delete process.env.CARDS_HOME);
    const empty = async () => {
      await w.pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [leagues]);
      await w.pool.query("DELETE FROM season_marks WHERE user_id = $1", [w.users.ann.id]);
    };
    // Warm: the modules compiled both ways, the connections open.
    setHome(null);
    await look();
    setHome("on");
    await look();

    await empty();
    out.first = (await look()).ms;
    const warm = [];
    for (let i = 0; i < LOOKS; i++) warm.push((await look()).ms);
    out.warm = warm;
    out.warmMedian = median(warm);
    const h = await readHome(w.users.ann.id);
    out.madePerLook = h.made;
    out.cards = h.lists.size;
    const { rows: kept } = await w.pool.query("SELECT count(DISTINCT league_id)::int AS n FROM game_cards WHERE league_id = ANY($1::uuid[])", [leagues]);
    out.kept = kept[0].n;
    setHome(null);
    const today = [];
    for (let i = 0; i < LOOKS; i++) today.push((await look()).ms);
    out.todayMedian = median(today);

    // Byte for byte: the shadow reads both ways each look and logs where they differ.
    const shadowLooks = async (n) => {
      setHome("shadow");
      process.env.CARDS_SHADOW_EVERY = "1";
      const warn = console.warn;
      const differs = [];
      console.warn = (...a) => {
        const line = a.map(String).join(" ");
        if (line.startsWith("[cards] differs")) differs.push(line);
        else warn(...a);
      };
      try {
        for (let i = 0; i < n; i++) await look();
      } finally {
        console.warn = warn;
        delete process.env.CARDS_SHADOW_EVERY;
      }
      for (const d of differs.slice(0, 20)) console.log(`[live-slate] ${d}`);
      return differs.length;
    };
    out.differs = await shadowLooks(3);

    console.log(`[live-slate] Home through cards, ${out.games} games, ${out.live} being played: first look ${out.first} ms CPU, warm median ${out.warmMedian} ms (${warm.join(", ")}), ${out.madePerLook} of ${out.cards} cards made a look, ${out.kept} of ${out.games} games with a card kept`);
    console.log(`[live-slate] Home today's way: warm median ${out.todayMedian} ms CPU (${today.join(", ")})`);
    const failures = [];
    const check = (ok, what) => {
      console.log(`[live-slate] ${ok ? "PASS" : "FAIL"}  ${what}`);
      if (!ok) failures.push(what);
    };
    check(out.differs === 0, `Home through cards is today's read, byte for byte, in three shadow looks during the games (${out.differs} differences)`);
    // BACKLOG 515: Home's cards on the season are kept while its games are played, and the next look makes none.
    check(out.kept === out.games && out.madePerLook === 0, `every game's card is kept while ${out.live} games are played, and a look makes none (${out.kept} of ${out.games} kept, ${out.madePerLook} made)`);

    // The review of the CPU pass, findings 2 and 3: the Games tab's miss on the season (its part reads the games being played, so its card
    // isn't kept) makes the episodes read's part with it (the show tab asks both: one making, not two), and no sheet (Home's next look reads
    // Home's own kept card, never this one). The hub's miss there (its standing reads nothing live) is kept, its sheet said for Home.
    const { gamesCards, hubCards, ALL } = fx.app("../../src/lib/server/cards.ts");
    const { rows: seats } = await w.pool.query(
      `SELECT DISTINCT ON (m.league_id) m.league_id, m.player_id, c.mark FROM league_memberships m
         JOIN game_cards c ON c.league_id = m.league_id AND c.seat = m.player_id
        WHERE m.user_id = $1 AND (c.list->'sheet'->>'keeps')::boolean ORDER BY m.league_id LIMIT 2`,
      [w.users.ann.id]
    );
    check(seats.length === 2, `two of the games keep answers (a sheet), each with its card (${seats.length})`);
    if (seats.length === 2) {
      const flags = { CARDS_GAMES: "on", CARDS_EPISODES: "on", CARDS_HUB: "on" };
      Object.assign(process.env, flags);
      try {
        const [g1, g2] = seats;
        const tab = (await gamesCards([{ leagueId: g1.league_id, seat: g1.player_id, markOf: () => g1.mark }])).get(`${g1.league_id}|${g1.player_id}`);
        check(!!tab?.made && tab.list.games !== undefined && tab.list.episodes !== undefined, `the Games tab's miss on the season makes the episodes read's part with its own (game ${g1.league_id}: games ${tab?.list.games !== undefined}, episodes ${tab?.list.episodes !== undefined})`);
        check(!!tab && tab.list.sheetMove === undefined, `and says no sheet, its card not being kept (game ${g1.league_id}: ${tab?.list.sheetMove === undefined ? "none" : "said"})`);
        const hub = (await hubCards([{ leagueId: g2.league_id, seat: g2.player_id, markOf: () => g2.mark }])).get(`${g2.league_id}|${g2.player_id}`);
        const { rows: hubKept } = await w.pool.query("SELECT (list->'hub') IS NOT NULL AS hub, (list->'sheetMove') IS NOT NULL AS sheet FROM game_cards WHERE league_id = $1 AND seat = $2", [g2.league_id, g2.player_id]);
        check(!!hub?.made && !!hubKept[0]?.hub && !!hubKept[0]?.sheet, `the hub's miss on the season is kept with its standing and the sheet Home reads (game ${g2.league_id}: ${hubKept[0] ? `hub ${hubKept[0].hub}, sheet ${hubKept[0].sheet}` : "no card kept"})`);
      } finally {
        for (const k of Object.keys(flags)) delete process.env[k];
      }
    }

    // Finding 5: your season mark moves with no game's version (a held game shown: sports_shown moves only yours). The cards whose sheet was
    // said at the mark you were at are asked for again at the next look and say it at this one, rather than the sheet read in full on every
    // look until each card's next moment.
    const { seasonMarks } = fx.app("../../src/lib/server/marks.ts");
    const { seasonSchedules } = fx.app("../../src/lib/server/schedule.ts");
    const { EVERYTHING } = fx.app("../../src/lib/server/guard.ts");
    const markNow = async () => {
      const m = (await seasonMarks(w.users.ann.id, [w.seasonId], await seasonSchedules([w.seasonId]))).get(w.seasonId);
      return m === EVERYTHING ? ALL : m;
    };
    const saidAt = async () =>
      (await w.pool.query("SELECT (list->'sheetMove'->>'at')::int AS at FROM game_cards WHERE league_id = ANY($1::uuid[]) AND (list->'sheetMove') IS NOT NULL", [leagues])).rows.map((r) => r.at);
    setHome("on");
    await look();
    const was = await markNow();
    await w.pool.query(
      `INSERT INTO sports_shown (user_id, league, event_id) SELECT $1, e.league, e.event_id FROM season_events e WHERE e.season_id = $2 ON CONFLICT DO NOTHING`,
      [w.users.ann.id, w.seasonId]
    );
    const moved = await markNow();
    const before = await saidAt();
    check(moved !== was && before.length > 0 && before.every((at) => at === was), `showing every game moves your season mark (${was === ALL ? "all" : was} to ${moved === ALL ? "all" : moved}), the kept sheets said at the old one (${before.length})`);
    await look();
    const after = await saidAt();
    check(after.length === before.length && after.every((at) => at === moved), `the next look says each kept sheet at your mark now (${after.filter((at) => at === moved).length} of ${after.length})`);
    const differsAfter = await shadowLooks(2);
    check(differsAfter === 0, `and Home through cards is still today's read, byte for byte (${differsAfter} differences)`);

    failed = failures.length > 0;
    console.log(`[live-slate] ${failed ? `${failures.length} failed` : "all passed"}`);
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  } catch (e) {
    console.error(`[live-slate] FAIL: ${e.message}`);
    failed = true;
  } finally {
    await w.pool.query("DELETE FROM sports_shown WHERE user_id = $1", [w.users.ann.id]).catch(() => {});
    setLiveBase(undefined);
    for (const [k, v] of Object.entries(was)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
    await fx.finish(w, { keep });
    globalThis.fetch = realFetch;
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
