// Dev-only check of BACKLOG 345 (and 382, the page's week in the slate's words; 383, the sheet's rest of the week): This week's Pick'em, once the week has begun, starts on the rest of this week. The user's call
// (2026-12-03): with Thursday's game kicked off, the Games tab's "Pick'em · Every game this week" starts on this week's games still to
// come; the ones already begun are locked and score nothing; each game still locks at its own kickoff. (It had started next week.)
//
// On nfl-slate-fixture.js (the recorded NFL season through the stand-in ESPN), the process clock an hour before the week's first
// Sunday game (Thursday's begun, and any before Sunday), as zt-nfl-ann:
//   the tile's start      POST /api/sports/start's { league, slate: {}, game: "pickem", only: true } (start.ts startSport): starts on
//                         this week, that week only, without opening the week past its start (no openPastAir)
//   the locks             a pick for a game already begun is refused ("has started"); one for a game still to come is taken
//   the same start again  (BACKLOG 344) the tile again, by anyone on the couch, opens the game it has (`already`); `another: true`
//                         starts a second
//   a drafted game        the One-week draft's start isn't moved: it still starts with the next week (its picks close at the week's
//                         first game)
//   the week played       the clock past its last game, the daily job run: only the picks made score; the games begun before the
//                         start score nothing
//
//   node scripts/dev-test/check-slate-midweek.js [--week=9] [--keep]
//
// --week: a week the recording has played, with games before Sunday (the 2026-11-15 recording's are 1 to 9).
// Needs the local database and the NFL recording (see nfl-slate-fixture.js); no app server, no browser, never the real ESPN. Its rows
// are the fixture's (--keep leaves them; the next run removes them first). Don't run it beside another check on nfl-slate-fixture.js.
const fx = require("./nfl-slate-fixture");

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const keep = process.argv.includes("--keep");
const WEEK = Number(arg("week", "9"));
let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)})` : ""}`);
  if (!ok) failures++;
  return ok;
}
const fact = (s) => console.log(`      ${s}`);

(async () => {
  const week = fx.weeksOf(fx.recording().input).find((w) => w.n === WEEK);
  if (!week || !week.games.length || week.games.some((g) => g.state !== "post" || !g.box)) throw new Error(`--week=${WEEK} isn't a week the recording has played`);
  // Sunday's first game (in the East): the games before it have begun by an hour before it.
  const sunday = week.games.find((g) => new Date(Date.parse(g.at) - 5 * 3600_000).getUTCDay() === 0);
  if (!sunday || sunday === week.games[0]) throw new Error(`${week.label} has no game before Sunday's`);
  const at = new Date(Date.parse(sunday.at) - 3600_000);
  const begun = week.games.filter((g) => Date.parse(g.at) <= at.getTime());
  const toCome = week.games.filter((g) => Date.parse(g.at) > at.getTime());
  const winner = (g) => (g.score[0] > g.score[1] ? g.home : g.score[1] > g.score[0] ? g.away : null);
  const w = await fx.up({ at: at.toISOString() });
  try {
    const { gameQuestions, answerQuestions } = fx.app("../../src/lib/server/answers.ts");
    const { startOptions } = fx.app("../../src/lib/server/start-game.ts");
    fact(`${week.label}: ${week.games.length} games, ${begun.length} begun (${begun.map((g) => g.name).join(", ")}); the clock at ${new Date().toISOString()}`);

    const o = await startOptions(w.users.ann, w.seasonId, w.couchId, null, new Date());
    check(o.underway?.number === WEEK && o.underway.left === toCome.length, `the options see ${week.label} under way with ${toCome.length} games to come`, { underway: o.underway, next: o.nextEpisode });

    // The tile's start.
    const started = await w.start("ann", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, tell: false });
    check(started.from === WEEK, `This week's Pick'em starts on ${week.label}, not the next week`, { from: started.from, name: started.name });
    fact(`started "${started.name}"`);
    const st = w.league(started.leagueId) instanceof Promise ? await w.league(started.leagueId) : w.league(started.leagueId);
    const span = st.settings?.game?.span ?? st.settings?.spec?.span ?? null;
    fact(`its span ${JSON.stringify(span)}`);
    const ep = (st.episodes ?? []).find((e) => e.number === WEEK);
    check(!ep?.openPastAir, `${week.label} isn't opened past its start (each game keeps its own lock)`, ep);

    // BACKLOG 382: the game's page says the week it plays in the slate's word, under way, never the show's next (G 10's air time).
    const { seasonHeaders } = fx.app("../../src/lib/server/show-space.ts");
    const { seasonGames } = fx.app("../../src/lib/server/season-games.ts");
    const terms = (await seasonHeaders([w.seasonId])).get(w.seasonId)?.show.terms;
    check(terms?.episode === "Week", "the slate's season calls an episode a Week (its cadence's word), not a Game", terms);
    const view = (await seasonGames(w.users.ann, w.seasonId, w.couchId, null, { only: new Set([started.leagueId]) })).games.find((x) => x.leagueId === started.leagueId);
    const sh = view?.sheet;
    check(sh?.episode === WEEK, `its sheet is on ${week.label} (the strip's week)`, sh);
    check(!!sh?.games && Date.parse(sh.games.first) <= at.getTime() && sh.games.last === new Date(Date.parse(week.last)).toISOString(), "the sheet knows the week began and when its last game starts (Under way · last game ...)", { games: sh?.games, last: week.last });
    const { inShowWords, showWords } = fx.app("../../src/lib/game/show-words.ts");
    const said = (view?.rules ?? []).map((r) => inShowWords(r, showWords(terms)));
    check(said.some((r) => r.startsWith("Before each week:")) && !said.some((r) => /episodes?/i.test(r)), "How it plays says each week, never the engine's episode", said);
    check((await gameQuestions(w.users.ann, w.seasonId, started.leagueId)).word === "Week", "its questions name the week in the season's word (Week 9, not Episode 9)");

    // BACKLOG 383: Start a game's sheet (the Confidence tile, "This week") starts a game whose picks lock game by game on the rest of
    // the week under way, as the sheet sends it (`late`, at the pace it chose); without `late` it starts with the next week.
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const { sportRail } = fx.app("../../src/lib/sports/start-games.ts");
    const { locksByGame } = fx.app("../../src/lib/game/spans.ts");
    const pickem = sportRail(fx.LEAGUE, { count: week.games.length, slate: true }).find((x) => x.id === "pickem").spec;
    const confidence = (from) => ({ ...pickem, span: { from, to: from }, ask: pickem.ask.map((q) => ({ ...q, confidence: true })) });
    check(locksByGame(confidence(WEEK)), "a confidence pool's picks lock game by game (the sheet offers it the rest of the week)");
    for (const pace of ["own", "live"]) {
      const c = await startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec: confidence(WEEK), name: `ZT Confidence ${pace}`, late: true, tell: false, pace });
      check(c.from === WEEK, `the rest of ${week.label} starts (at ${pace === "own" ? "your own pace" : "the same time"})`, c);
      const cq = (await gameQuestions(w.users.ann, w.seasonId, c.leagueId)).questions[0];
      check(cq?.games?.filter((g) => g.started).length === begun.length, `its ${begun.length} begun shown as started`, cq?.games?.map((g) => g.started));
      let no = null;
      try {
        await answerQuestions(w.users.ann, w.seasonId, c.leagueId, { episode: WEEK, answers: { winner: { [begun[0].id]: { answer: begun[0].home, confidence: 1 } } } });
      } catch (e) {
        no = e.message;
      }
      check(!!no && /has started/.test(no), `a pick for ${begun[0].name} (begun) is refused`, no ?? "taken");
      const ranked = Object.fromEntries(toCome.map((g, i) => [g.id, { answer: winner(g) ?? g.home, confidence: week.games.length - i }]));
      const ca = await answerQuestions(w.users.ann, w.seasonId, c.leagueId, { episode: WEEK, answers: { winner: ranked } });
      check(Object.keys(ca.questions[0].mine ?? {}).length === toCome.length, `the ${toCome.length} to come are ranked and taken`, ca.questions[0].mine);
    }
    const nextWeek = await startFromSpec(w.users.bo, w.seasonId, w.couchId, { spec: confidence(WEEK + 1), name: "ZT Confidence next", tell: false, pace: "live" }).catch((e) => ({ error: e.message }));
    check(!nextWeek.error, `without it, it starts with the next week (${WEEK + 1})`, nextWeek);

    // BACKLOG 344: the tile again (a tap, a reload, a tap; by someone else on the couch too) opens this one; Start another makes a second.
    const again = await w.start("bo", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, tell: false });
    check(again.already === true && again.leagueId === started.leagueId, "the same start again opens the couch's game (already), nothing new", again);
    const another = await w.start("ann", { league: fx.LEAGUE, slate: {}, game: "pickem", only: true, tell: false, another: true });
    check(!another.already && another.leagueId !== started.leagueId, "Start another starts a second", another);
    fact(`the second: "${another.name}"`);

    // The locks: a game begun refuses a pick; one to come takes it.
    const q = (await gameQuestions(w.users.ann, w.seasonId, started.leagueId)).questions[0];
    check(q.each === "game" && q.games?.length === week.games.length, `it asks about each of the week's ${week.games.length} games`, { each: q.each, games: q.games?.length });
    check(!q.closed, "the week's question is open", q.closed);
    const lockedThere = q.games?.filter((g) => g.started).map((g) => g.id) ?? [];
    check(lockedThere.length === begun.length, `the games begun show as started (${lockedThere.length} of ${begun.length})`, lockedThere);
    let refused = null;
    try {
      await answerQuestions(w.users.ann, w.seasonId, started.leagueId, { episode: WEEK, answers: { winner: { [begun[0].id]: winner(begun[0]) ?? begun[0].home } } });
    } catch (e) {
      refused = `${e.status ?? ""} ${e.message}`;
    }
    check(!!refused && /has started/.test(refused), `a pick for ${begun[0].name} (begun) is refused`, refused ?? "taken");
    const picks = Object.fromEntries(toCome.map((g) => [g.id, winner(g) ?? g.home]));
    const a = await answerQuestions(w.users.ann, w.seasonId, started.leagueId, { episode: WEEK, answers: { winner: picks } });
    check(Object.keys(a.questions[0].mine ?? {}).length === toCome.length, `picks for the ${toCome.length} games to come are taken`, a.questions[0].mine);

    // A drafted game's start isn't moved: its picks close at the week's first game.
    const draft = await w.start("bo", { league: fx.LEAGUE, slate: {}, game: "short", only: true, tell: false }).catch((e) => ({ error: e.message }));
    check(draft.error || draft.from === WEEK + 1, `the One-week draft still starts with the next week`, draft);

    // The week played.
    const errors = await w.days(new Date(Date.parse(week.last) + 8 * 3600_000).toISOString());
    fact(`the week played (${errors.length} errors from the daily job)`);
    const g = await gameQuestions(w.users.ann, w.seasonId, started.leagueId, WEEK);
    const right = toCome.filter((x) => winner(x) !== null).length;
    check(g.points === right, `graded: ${g.points} points, one for each right pick of the ${toCome.length} games to come (${right}); the ${begun.length} begun score nothing`, { points: g.points, verdict: g.questions[0]?.verdict });
  } finally {
    await fx.finish(w, { keep });
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exitCode = failures ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
