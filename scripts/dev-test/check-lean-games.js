// Dev-only check of docs/PLAN-settle-once.md step 1b: a game that names nobody (a Pick'em: game-spec's needsPeople) is stored without
// its season's people (db.ts storedWithoutPeople), plays and grades a week as it always did, is never saved with them by a write, gets
// them back the moment it names someone or anything in it points at one of them, and isn't touched by a roster update (season-cast.ts
// applyApprovedCastToLeagues). Nobody is asked to add a cast it never names, and the season's reads that take a game for the season's
// people (its stats, How it works, Episodes' "still in": db.ts fillPeople) still list them all.
//
// On nfl-slate-fixture.js (the recorded NFL season through the stand-in ESPN, about 2,550 people; no app server), the clock an hour before
// the week's first game, as zt-nfl-ann. `--week=<n>` (9 by default) must be a week the recording has played.
//
//   node scripts/dev-test/check-lean-games.js [--week=9] [--keep]
//
// Needs the local database (the fixture refuses any other) and the recording in .ui-atlas/fixtures/espn/. Brings the fixture up and down
// (--keep leaves it); zt rows only. Exits 1 on any failure.
const fx = require("./nfl-slate-fixture");

const WEEK = Number((process.argv.find((a) => a.startsWith("--week=")) ?? "--week=9").slice(7));
const keep = process.argv.includes("--keep");
let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})` : ""}`);
  if (!ok) failures++;
  return ok;
}

(async () => {
  const week = fx.weeksOf(fx.recording().input).find((w) => w.n === WEEK);
  if (!week || week.games.some((g) => g.state !== "post" || !g.box)) throw new Error(`--week=${WEEK} isn't a week the recording has played`);
  const winner = (g) => (g.score[0] > g.score[1] ? g.home : g.score[1] > g.score[0] ? g.away : null);
  const decided = week.games.filter((g) => winner(g) !== null);
  const w = await fx.up({ at: new Date(Date.parse(week.first) - 3600_000).toISOString() });
  let id = null;
  try {
    const { gameQuestions, answerQuestions } = fx.app("../../src/lib/server/answers.ts");
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const { withLeagueLock, storedWithoutPeople } = fx.app("../../src/lib/server/db.ts");
    const { applyApprovedCastToLeagues, approvedCastFor } = fx.app("../../src/lib/server/season-cast.ts");
    const StateLogic = require("../../src/lib/game/state-logic.js");
    const gallery = require("../../src/lib/game/start-gallery/sports.json").bases;
    const people = async () => (await w.pool.query("SELECT count(*)::int AS n FROM season_cast WHERE season_id = $1", [w.seasonId])).rows[0].n;
    const stored = async () => (await w.pool.query("SELECT jsonb_array_length(state->'castaways') AS n, length(state::text) AS size, updated_at FROM leagues WHERE id = $1", [id])).rows[0];
    const seasonPeople = await people();
    check(seasonPeople > 2000, `the slate's season has its people (${seasonPeople})`);

    // Made as Start a game makes it.
    const spec = gallery.find((b) => b.id === "sp-pickem").spec;
    const made = await startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec: { ...spec, span: { from: WEEK, to: w.slate.episodes } }, name: "ZT lean Pick'em", tell: false }, new Date());
    id = made.leagueId;
    const s0 = await stored();
    check(storedWithoutPeople(await w.league(id)), "a Pick'em is a game that names nobody");
    check(s0.n === 0 && s0.size < 200_000, `it's stored without its people (${s0.n} of ${seasonPeople}, ${Math.round(s0.size / 1000)} KB)`, s0);

    // Played: every game picked, the week run a day at a time with the daily job each morning, then graded for someone who sees scores.
    const q = (await gameQuestions(w.users.ann, w.seasonId, id)).questions[0];
    check(q?.each === "game" && q.games?.length === week.games.length, `it asks about each of the week's ${week.games.length} games`, { each: q?.each, games: q?.games?.length });
    const picks = Object.fromEntries(week.games.map((g) => [g.id, winner(g) ?? g.home]));
    const a = await answerQuestions(w.users.ann, w.seasonId, id, { episode: WEEK, answers: { winner: picks } });
    check(Object.keys(a.questions[0].mine ?? {}).length === week.games.length, "every pick taken");
    const errors = await w.days(new Date(Date.parse(week.last) + 8 * 3600_000).toISOString());
    check(errors.length === 0, "the week played, its finals kept", errors);
    await w.pool.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false", [w.users.ann.id]);
    const graded = await gameQuestions(w.users.ann, w.seasonId, id, WEEK);
    check(graded.points === decided.length, `graded: ${graded.points} of ${decided.length} points, one for each right pick`, { points: graded.points, verdict: graded.questions[0]?.verdict?.state });
    const s1 = await stored();
    check(s1.n === 0, `still stored without its people after the week's writes (${s1.n})`);

    // A write sees the people as it always did; with nothing that names them, it saves without them.
    let seen = -1;
    await withLeagueLock(id, (s) => {
      seen = s.castaways.length;
    });
    check(seen > 2000, `a write's rules see the season's people, filled in first (${seen})`);
    check((await stored()).n === 0, "and it's saved without them again");

    // Nobody's asked for a cast it never names (commissioner-items.ts: the to-do a game with no people gets).
    const { commissionerItems } = fx.app("../../src/lib/game/commissioner-items.ts");
    const todo = commissionerItems(await w.league(id)).map((i) => i.id);
    check(!todo.includes("cast"), "nobody's asked to add a cast it never names", todo);

    // The season's reads that take one of your games for the season's people find them all, filled in from the season.
    const { seasonStats } = fx.app("../../src/lib/server/season-stats.ts");
    const { seasonHowItWorks } = fx.app("../../src/lib/server/how-it-works.ts");
    const { seasonEpisodes } = fx.app("../../src/lib/server/season-episodes.ts");
    const [st, hiw, eps] = await Promise.all([
      seasonStats(w.users.ann, w.seasonId, w.couchId, {}),
      seasonHowItWorks(w.users.ann, w.seasonId, w.couchId),
      seasonEpisodes(w.users.ann, w.seasonId, w.couchId),
    ]);
    check(st.cast.length === seen, `the season's stats list its people (${st.cast.length} of ${seen})`);
    check((hiw.cast ?? []).length === seen, `How it works lists them (${(hiw.cast ?? []).length})`);
    check(eps.stillIn === seen, `Episodes counts them still in (${eps.stillIn})`);
    check((await stored()).n === 0, "and none of those reads stores them");

    // A second one (one week long: starting the same game twice is the first one, the double-tap guard), where something points at one
    // of its people (a note holding an id, as a pick of someone would): it keeps them.
    const pointed = await startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec: { ...spec, span: { from: WEEK, to: WEEK } }, name: "ZT lean Pick'em, pointed", tell: false }, new Date());
    check(pointed.leagueId !== id, "a second game is made");
    await withLeagueLock(pointed.leagueId, (s) => {
      s.settings.ztNote = `about ${s.castaways[0].id}`;
    });
    const p = (await w.pool.query("SELECT jsonb_array_length(state->'castaways') AS n FROM leagues WHERE id = $1", [pointed.leagueId])).rows[0];
    check(p.n > 2000, `a game where anything points at one of its people is stored with them (${p.n})`);

    // A roster update passes it by.
    const lean = await stored();
    check(lean.n === 0, `before it, still stored without its people (${lean.n})`);
    const before = lean.updated_at.getTime();
    const approved = await w.pool.connect().then(async (c) => {
      try {
        return await approvedCastFor(c, w.slug, w.seasonNumber);
      } finally {
        c.release();
      }
    });
    if (approved) {
      const results = await applyApprovedCastToLeagues(w.slug, w.seasonNumber, approved.cast, approved.tribesFromEpisode);
      check(!results.some((r) => r.leagueId === id), "a roster update leaves it out", results.filter((r) => r.leagueId === id));
      check(results.some((r) => r.leagueId === pointed.leagueId), "and still reaches one stored with its people");
    } else check(true, "a roster update leaves it out (the slate's cast isn't approved: nothing to apply)");
    check((await stored()).updated_at.getTime() === before, "nor is it written by one");

    // Once it names someone (its rules changed to a Prop sheet's, with a question about a player), it keeps its people.
    const props = gallery.find((b) => b.id === "sp-props").spec;
    await withLeagueLock(id, (s) => {
      s.settings.game = { ...StateLogic.gameOf(s), ask: props.ask };
    });
    const s2 = await stored();
    check(!storedWithoutPeople(await w.league(id)) && s2.n > 2000, `a game that names someone is stored with its people (${s2.n})`, s2);
  } finally {
    await fx.finish(w, { keep });
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASS");
  if (failures) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
