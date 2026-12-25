// Who's in a season and who's out, by its results alone (season_decisions), with no game's state in hand: the desk's cast, the watch
// along's faces, Weekly Calls, a poll's options, what research is told. Somebody who's come back is in again until they go again
// (docs/PLAN-returns.md), as the engine has it (state-logic.js StintLogic): both read one person's nights the one way (stints.js).
//
//   const at = await whoIsIn(pool, seasonId, { through: n });
//   at.goneBefore("Ada Moat", 7)     out going into Episode 7
//
// Asked by name, in any case: the season's own spelling (a result put right names who it's put right to). A season's row for each exit
// and each return, one query. `through` is the caller's guard: hand it the viewer's mark, and nothing after it is read.
const { isReturn, stintsOf } = require("../src/lib/game/stints.js");

const key = (name) => String(name || "").trim().toLowerCase();

/** The reader over results in hand: rows of { n, name, method, back } in any order. */
function whoIsInOf(rows) {
  const nights = new Map();
  for (const r of rows) {
    const theirs = nights.get(key(r.name)) || new Map();
    const night = theirs.get(r.n) || { n: r.n, out: null, back: false };
    if (r.back) night.back = true;
    else if (!night.out) night.out = { method: r.method || null };
    theirs.set(r.n, night);
    nights.set(key(r.name), theirs);
  }
  const stints = new Map([...nights].map(([k, by]) => [k, stintsOf([...by.values()].sort((a, b) => a.n - b.n))]));
  const spells = (name) => (stints.get(key(name)) || { stints: [] }).stints;
  const exit = (name, k = Infinity) => {
    const s = [...spells(name)].reverse().find((x) => x.from === null || x.from <= k);
    return s && s.out !== null && s.out <= k ? { episode: s.out, method: s.exit.method } : null;
  };
  const gone = (name, k = Infinity) => exit(name, k) !== null;
  const backIn = (name, n) => spells(name).some((s) => s.from === n);
  return {
    /** Everybody with an exit or a return, in lower case. */
    names: [...stints.keys()],
    /** The exit they're out by at episode k's end ({ episode, method }), or null while they're in. */
    exit,
    /** Out at episode k's end (k left out: as far as was read). */
    gone,
    /** Out going into episode n. */
    goneBefore: (name, n) => gone(name, n - 1),
    /** Came back in episode n. */
    backIn,
    /** In the game for any of episode n: in going into it, or back in it. */
    playedIn: (name, n) => !gone(name, n - 1) || backIn(name, n),
    /** Whether they left in episode n, whatever came of them since. */
    leftIn: (name, n) => spells(name).some((s) => s.out === n),
    /** What can't be right: a second exit with no return between, a return with no exit before it. [{ name (lower case), episode, what }] */
    doubts: () => [...stints].flatMap(([name, x]) => x.doubts.map((d) => ({ name, episode: d.n, what: d.what }))),
  };
}

/**
 * The reader for a season, through an episode. `staged`: what's reported and not decided yet counts too (never what was rejected), for what
 * only guides a question.
 */
async function whoIsIn(db, seasonId, { through = Infinity, staged = false } = {}) {
  const { rows } = await db.query(
    `SELECT episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method) AS method,
            COALESCE(applied->>'eventType', event_type) AS type
       FROM season_decisions
      WHERE season_id = $1 AND episode_number <= $2 AND (CASE WHEN $3 THEN status <> 'rejected' ELSE status = 'accepted' END)
        AND (kind = 'elimination' OR (kind = 'event' AND COALESCE(applied->>'eventType', event_type) LIKE '%CameBack'))
      ORDER BY episode_number, created_at`,
    [seasonId, Number.isFinite(through) ? through : 100000, staged]
  );
  return whoIsInOf(rows.filter((r) => r.kind === "elimination" || isReturn(r.type)).map((r) => ({ n: r.n, name: r.name, method: r.method, back: r.kind !== "elimination" })));
}

module.exports = { whoIsIn, whoIsInOf };
