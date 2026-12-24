/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check: is what the app says about what's due in a sport's games true? due-check.js's question, for a league's season (docs/PLAN-games-due.md):
// a week's picks, a season of them, a head to head, a call on one game, a season league's lineup, a draft in turns, and a team with nothing to
// set, at each moment of a real recorded NFL week, for one person. What her games' own routes would still take from her, beside what every place
// that says it says: Home's list, the league's Schedule ("Your move"), the game's row on the league's Games, its own page, and the hourly push.
//
//   node scripts/dev-test/due-check-sports.js [--league=basketball/nba|baseball/mlb|hockey/nhl] [--week=9] [--games=week,season,...] [--say] [--keep]
//
// The moments: `days` (three days before the week's first game), `hour` (an hour before it), `some` (every pick in but the week's last game; a
// starter's place empty), `begun` (an hour into the first game), `last` (an hour before the last one), `done` (that pick in, the lineup full), `on`
// (the last one on), `next` (the Wednesday after: the next week's is open, last week's scores not looked at).
//
// Prints each kind of disagreement once, worst first; exits 1 while there are any. No server and no browser: the routes are called in this process
// on nfl-slate-fixture.js (the recorded NFL season, or a made-up daily league of daily-league.js; the process's own clock). Needs this checkout's own local database and the recording (.ui-atlas/fixtures/espn/).
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const LEAGUE = opt("league", "football/nfl");
if (LEAGUE !== "football/nfl") process.env.ZT_SLATE = LEAGUE;
const fx = require("./nfl-slate-fixture");
const SAY = args.includes("--say");
const WEEK = Number(opt("week", LEAGUE === "football/nfl" ? "9" : "2"));
const only = opt("games", "").split(",").filter(Boolean);
const HOUR = 3600_000, MIN = 60_000;
const iso = (t) => new Date(t).toISOString();
globalThis.React = require("react");
// (The app says how long each read took: not this check's to print.)
const line = console.log;
console.log = (...a) => (/^.timing/.test(String(a[0])) ? undefined : line(...a));

(async () => {
  const weeks = fx.weeksOf(fx.recording().input);
  const week = weeks.find((w) => w.n === WEEK), after = weeks.find((w) => w.n === WEEK + 1);
  const [first, last] = [Date.parse(week.first), Date.parse(week.last)];
  // (A daily league plays every day: the day of its week's first game, before it.)
  const w = await fx.up({ at: iso(first - Number(opt("before", LEAGUE === "football/nfl" ? "76" : "10")) * HOUR), people: 2 });
  const { pool } = w;
  const A = require("./in-process").app();
  const found = new Map();
  try {
    const S = fx.app("../../src/lib/game/state-logic.js");
    const { readyLeague } = fx.app("../../src/lib/server/league-read.ts");
    const { withLeagueLock } = fx.app("../../src/lib/server/db.ts");
    const { addBot } = fx.app("../../src/lib/game/computer-players.ts");
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const { pushSportsPicks } = fx.app("../../src/lib/server/sports/pick-pushes.ts");
    const { pushSportsLineups } = fx.app("../../src/lib/server/sports/lineup-pushes.ts");
    const J = require("jiti")(__filename, { interopDefault: true, jsx: true, moduleCache: true, alias: { "@": require("path").join(__dirname, "..", "..", "src"), "@db": require("path").join(__dirname, "..", "..", "db") } });
    const { glanceOf } = J("../../src/lib/game/glance.ts");
    const { movesOf } = J("../../src/new/show/your-move.ts");
    const { moveWords } = J("../../src/lib/sports/game-glance.ts");
    const { leagueMove } = J("../../src/lib/sports/league-move.ts");
    const { stampLineupDue } = fx.app("../../src/lib/server/sports/lineup-stamp.ts");
    const { lineupNeeds } = require("../../src/lib/sports/lineup-due.js");
    const { lockTime } = J("../../src/new/clock.ts");
    const base = (id) => require("../../src/lib/game/start-gallery/sports.js").sportSpec(id, LEAGUE);

    // Her games.
    const { rows: at0 } = await pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [w.seasonId, week.games[0].id]);
    const from = Number(at0[0].episode), to = w.regular, G = {};
    const spec = (id, span, name) => startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec: { ...base(id), span }, name, tell: false }, new Date());
    const league = async (name, game) => {
      const s = await w.start("ann", { seasonId: w.seasonId, game, tell: false, name, another: true });
      return s.leagueId;
    };
    const drafted = async (id, seats) => {
      await withLeagueLock(id, (st) => {
        for (let i = st.players.length; i < seats; i++) addBot(st, "normal");
        for (const p of st.players) p.automated = true;
        S.DraftLogic.forceStart(st);
      });
      let st = await readyLeague(id, await w.league(id));
      for (let i = 0; i < 20 && !S.DraftLogic.currentTurn(st)?.isComplete; i++) st = await readyLeague(id, await w.league(id));
      await withLeagueLock(id, (x) => void (x.players[0].automated = false));
      return id;
    };
    const make = {
      week: async () => (await spec("sp-pickem", { from, to: from }, `Pick'em · Week ${from}`)).leagueId,
      season: async () => (await spec("sp-pickem", { from, to }, "Season Pick'em")).leagueId,
      h2h: async () => (await spec("sp-h2h-pickem", { from, to }, "Pick'em head to head")).leagueId,
      totals: async () => (await spec("sp-totals", { from, to: from }, `Over/under · Week ${from}`)).leagueId,
      league: async () => drafted(await league("Season league", "season"), 6),
      best: async () => drafted(await league("Best Ball", "bestBall"), 4),
      draft: async () => {
        // Her turn, the draft under way and nobody else to wait on.
        const id = await league("Draft night", "season");
        await withLeagueLock(id, (st) => {
          for (let i = st.players.length; i < 6; i++) addBot(st, "normal");
          S.DraftLogic.forceStart(st);
        });
        await readyLeague(id, await w.league(id));
        return id;
      },
    };
    for (const [k, f] of Object.entries(make)) {
      if (only.length && !only.includes(k)) continue;
      try {
        G[k] = await f();
      } catch (e) {
        console.log(`(${k} doesn't start: ${e.message})`);
      }
    }
    // (Made now by the process's clock: the database's own is weeks on, and a game that began before a game of picks was made isn't in it.)
    await pool.query("UPDATE leagues SET created_at = $2 WHERE id = ANY($1::uuid[])", [Object.values(G), new Date()]);
    const ann = await A.signIn("zt_nfl_ann", fx.PASSWORD);
    const get = async (url) => {
      const r = await ann("GET", url);
      if (r.status !== 200) throw new Error(`${url}: ${r.status} ${r.json?.error ?? ""}`);
      return r.json;
    };
    const answers = (id) => `/api/seasons/${w.seasonId}/answers?league=${id}`;

    /** What her game would still take: { kind, n, next (its first lock), episode }. */
    const truthOf = async (k, id, play, drafts) => {
      const d = drafts.find((x) => x.leagueId === id);
      if (d && d.phase !== "done") return d.clock?.playerId === d.you && d.you ? { kind: "draftTurn", n: 1, next: null } : null;
      const st = await readyLeague(id, await w.league(id));
      if (S.AnswerLogic.questions(st).length) {
        const q = await get(answers(id));
        const open = q.questions.filter((x) => x.status === "open");
        const left = open.flatMap((x) => (x.each === "game" ? x.games.filter((g) => !g.started && !g.called && !g.waits && Date.parse(g.startsAt) > Date.now() && x.mine?.[g.id] == null) : x.mine == null ? [{ startsAt: x.closesAt }] : []));
        return left.length ? { kind: "questions", n: left.length, next: Math.min(...left.map((g) => Date.parse(g.startsAt))), episode: q.episode } : null;
      }
      const g = play.games.find((x) => x.leagueId === id);
      const L = g?.lineup;
      if (!L || !L.need) return null;
      const free = L.roster.filter((c) => !L.starters.includes(c));
      // An empty place somebody could still go in, tried on the route itself with each of the bench; or a starter who can't play (a bye, ruled
      // out), by the one rule every place reads (lineup-due.js), on the week it says is open.
      const read = lineupNeeds(await stampLineupDue(st), g.playerId, Date.now());
      const fix = (read?.needs ?? []).filter((n) => n.kind !== "empty" && n.kind !== "unset");
      if (fix.length) return { kind: "lineup", n: fix.length, next: Math.min(...fix.map((n) => n.lock ?? Infinity)), episode: read.episode };
      if (L.starters.length >= L.need || !free.length) return null;
const put = (ids) => ann("PUT", `/api/leagues/${id}/episodes/${L.epId}/lineups/${g.playerId}`, { castawayIds: ids });
      for (const c of free) {
        if ((await put([...L.starters, c])).status !== 200) continue;
        await put(L.starters); // (as she had it)
        return { kind: "lineup", n: L.need - L.starters.length, next: null, episode: L.episode };
      }
      return null;
    };

    const look = async (moment) => {
      const [home, play, drafts, waivers] = [await get("/api/me/home"), await get(`/api/seasons/${w.seasonId}/games?couch=${w.couchId}`), (await get(`/api/seasons/${w.seasonId}/draft?couch=${w.couchId}`)).games ?? [], (await get(`/api/seasons/${w.seasonId}/waivers?couch=${w.couchId}`)).games ?? []];
      const pushes = [];
      const send = async (_pool, to, _kind, message) => {
        for (const u of to) {
          const m = message({ userId: u, tz: "America/New_York" });
          // (Several games' as one: the first's push says them, the rest are the bell's.)
          if (m && u === w.users.ann.id) pushes.push({ league: m.next.split("/").pop(), quiet: !!m.bellOnly, words: m.bellOnly ? "in the push for them all" : `${(m.push ?? m).title} / ${(m.push ?? m).body}` });
        }
        return { kept: to.length };
      };
      const ids = Object.values(G);
      // What the job told her as the clock moved here (nothing's said twice, so it isn't said again above).
const day = (t) => new Date(t).toLocaleDateString("en-US", { timeZone: "America/New_York" });
      const told = (await pool.query("SELECT key, title, body FROM notifications WHERE user_id = $1 AND key ~ '^s(lineup|pick):'", [w.users.ann.id])).rows
        // (A lineup's problem is told once a week, a game's picks left once a day.)
        .filter((r) => (r.key.startsWith("slineup:") ? Object.values(G).includes(r.key.split(":")[1]) : day(Number(r.key.split(":").pop())) === day(Date.now())))
        .map((r) => ({ league: r.key.split(":")[1], week: Number(/:w(\d+)-/.exec(r.key)?.[1] ?? 0), words: `told: ${r.title} / ${r.body}` }));
      await pushSportsPicks({ now: new Date(), only: ids, providers: w.providers, send });
      await pushSportsLineups({ now: new Date(), only: ids, send });
      const here = home.shows.find((s) => s.seasonId === w.seasonId);
      const mine = home.moves.filter((m) => ids.includes(m.leagueId));
      const top = leagueMove(here.games.filter((g) => !g.archived).flatMap((g) => home.moves.filter((m) => m.leagueId === g.leagueId).slice(0, 1)));
      if (SAY) console.log(`\n== ${moment} (${lockTime(Date.now())})\n   Your move: ${top ? [top.title, top.line].join(" | ") : "(nothing)"}`);
      const truths = {};
      for (const [k, id] of Object.entries(G)) {
        const t = (truths[k] = await truthOf(k, id, play, drafts));
        const g = play.games.find((x) => x.leagueId === id);
        const m = mine.find((x) => x.leagueId === id) ?? null;
        const gl = g ? glanceOf(g).now : null;
        const card = g ? movesOf(g, { seasonId: w.seasonId, episode: "Week", names: null, sport: LEAGUE, when: (x) => lockTime(Date.parse(x)), draft: drafts.find((x) => x.leagueId === id), waivers: waivers.find((x) => x.leagueId === id) }) : [];
        const push = [...pushes.filter((x) => x.league === id).map((x) => x.words), ...told.filter((x) => x.league === id && (!x.week || x.week === t?.episode) && !pushes.some((y) => y.league === id)).map((x) => x.words)].join(" + ") || null;
        const said = { home: { due: !!m, words: m ? `${moveWords(m.text)}${m.deadline ? ` by ${lockTime(Date.parse(m.deadline))}` : ""}` : "(nothing)" }, page: { due: gl?.state === "due" || card.some((c) => c.due), words: [gl && `${gl.state}: ${gl.title} / ${gl.sub}`, ...card.map((c) => `${c.due ? "DUE " : ""}${c.title} / ${c.line}`)].filter(Boolean).join(" + ") } };
        if (SAY) console.log(`   ${k.padEnd(7)} truth ${t ? `${t.kind} ×${t.n}${t.next ? ` by ${lockTime(t.next)}` : ""}${t.episode ? ` (wk ${t.episode})` : ""}` : "nothing"}\n           home  ${said.home.words}\n           page  ${said.page.words}\n           push  ${push ?? "-"}`);
        const add = (rank, what, words) => {
          const key = `${rank} ${what} ${k}`;
          if (!found.has(key)) found.set(key, { rank, what, k, moment, words });
        };
        // (The page draws a game of questions from its sheet, read here as the truth: its glance only counts for the rest.)
        for (const [place, x] of Object.entries(said)) {
          if (t && !x.due) add(0, `${place} is quiet over a move`, `${t.kind} ×${t.n} open; it says "${x.words}"`);
          if (!t && x.due) add(1, `${place} asks for something that can't be done`, `"${x.words}"`);
        }
        if (t?.next && m?.deadline && Math.abs(Date.parse(m.deadline) - t.next) > MIN) add(2, "home gives another time", `${lockTime(Date.parse(m.deadline))}, and it's ${lockTime(t.next)}`);
        // Within an hour and a half of a lock somebody who forgets has been told, or never is.
        const near = t && (t.next ?? (t.kind === "lineup" && m?.deadline ? Date.parse(m.deadline) : null));
        if (near && near - Date.now() <= 90 * MIN && !push) add(0, "nothing tells her before it locks", `${t.kind} ×${t.n}, ${lockTime(near)}`);
        if (!t && push && !push.startsWith("told:")) add(1, "a push for something that can't be done", push);
      }
      const due = Object.entries(truths).filter(([, t]) => t?.next).sort((a, b) => a[1].next - b[1].next)[0];
      if (due && top && top.at != null && top.at - due[1].next > MIN) found.set("soonest", { rank: 3, what: "the league's Your move isn't the soonest", k: due[0], moment, words: `"${top.title} | ${top.line}", and ${due[0]}'s locks ${lockTime(due[1].next)}` });
      if (top && top.at != null && !top.line.includes(lockTime(top.at))) found.set("when", { rank: 3, what: "the league's Your move doesn't say when", k: "-", moment, words: top.line });
      const loud = pushes.filter((p) => !p.quiet && p.league !== G.league);
      if (loud.length > 1) found.set("many", { rank: 4, what: `${loud.length} pushes at once`, k: "-", moment, words: loud.map((p) => p.words).join(" + ") });
    };

    /** Her picks: every game open but `leave` of them, the last to start. */
    const pick = async (leave) => {
      for (const [k, id] of Object.entries(G)) {
        if (!["week", "season", "h2h", "totals"].includes(k)) continue;
        const q = (await get(answers(id))).questions[0];
        const open = q.games.filter((g) => !g.started && Date.parse(g.startsAt) > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        const mine = { ...(q.mine ?? {}) };
        for (const g of open.slice(0, open.length - leave)) mine[g.id] ??= q.answer === "overUnder" ? "over" : g.sides[0].id;
        const r = await ann("POST", answers(id), { episode: (await get(answers(id))).episode, answers: { [q.id]: mine } });
        if (r.status !== 200) console.log(`(${k}: picks not taken: ${r.status} ${r.json?.error})`);
      }
    };
    const lineup = async (short) => {
      if (!G.league) return;
      const g = (await get(`/api/seasons/${w.seasonId}/games?couch=${w.couchId}`)).games.find((x) => x.leagueId === G.league), L = g?.lineup;
      if (!L) return console.log("(no lineup: the draft is unfinished)");
      const ids = short ? L.starters.slice(0, -1) : [...L.starters, ...L.roster.filter((c) => !L.starters.includes(c))];
      for (const c of short ? [ids] : L.roster.filter((x) => !L.starters.includes(x)).map((x) => [...L.starters, x])) {
        const r = await ann("PUT", `/api/leagues/${G.league}/episodes/${L.epId}/lineups/${g.playerId}`, { castawayIds: c });
        if (r.status === 200) return;
        if (short) console.log(`(lineup not taken: ${r.status} ${r.json?.error})`);
      }
    };
    const to_ = async (t) => {
      w.advance(iso(t));
      await w.daily();
    };

    await look("days");
    await to_(first - HOUR);
    await look("hour");
    await pick(1);
    await lineup(true);
    await look("some");
    await to_(first + HOUR);
    await look("begun");
    await to_(last - HOUR);
    await look("last");
    await pick(0);
    await lineup(false);
    await look("done");
    await to_(last + HOUR);
    await look("on");
    await w.days(iso(Date.parse(after.first) - 30 * HOUR));
    await look("next");
    await to_(Date.parse(after.first) - HOUR);
    await look("nextHour");
  } finally {
    await A.close();
    await fx.finish(w, { keep: args.includes("--keep") });
  }
  const list = [...found.values()].sort((a, b) => a.rank - b.rank);
  console.log(list.length ? `\n${list.length} kinds of disagreement, worst first:` : "\nEvery place agrees with what's true.");
  for (const f of list) console.log(`  ${f.what} (${f.k}, ${f.moment}): ${f.words}`);
  process.exit(list.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
