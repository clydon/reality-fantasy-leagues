// What a rulebook's moments are worth, put right by itself (the user, 2026-12-30): the lists that were priced before a built moment stood on a rung of ours
// (formats/moment-worth.js), priced again the way a new one is, and never a number somebody chose.
//
//   momentCounts(db, seasonId)   how often each of a season's moments has really happened: over its own episodes with results and the show's earlier seasons',
//                                { <moment id>: { episodes, times } }, and on a show with a secret role how many did it and had the role by then ({ people, hidden }), for reviewScores' `counts`. Read when a list is priced or priced again, never on its own,
//                                so a season being played keeps its prices.
//   repriced(blocks, answers, counts, { steps })   a list's new prices -> { blocks, moved: [{ id, label, before, after }], kept: [{ id, label, points }] }
//   gamesOwn(own, blocks, was, formats, { steps })   whether somebody chose a game's own points
//   gameInPoints(own, blocks, given, aliases)   those, from steps to points
//   answersFor(db, rulebook)     what its prices could have come from: every What scores answer it was given, or a rulebook it was made from had been given by then,
//                                [{ answer, at, unitsIn }] (unitsIn: how many points a step was where it was asked for)
//   beforeOurs(db, rulebook)     the list as it was before the app priced it again by itself, however many times it has -> { blocks, gave: [every table of numbers it had on the way] }
//
// Whose a number is: the rulebook doesn't say, so it's worked out. It's the app's own when the list has no number for the moment (what its kind starts at), or when it's what
// an answer it was given comes to (asWas: the arithmetic of the time). Anything else is somebody's, and stays. A list with numbers of its own that no
// answer ever priced (the ones the app ships written by hand, Survivor's and every season made from it) is somebody's whole.
//
// A list gone over before is judged as it was before that (beforeOurs), so it ends the same whether an earlier pass ever got to it or not.
//
// One a person chose for good says so itself (momentNotes.fixed), and nothing here moves it.
//
// `steps`: the list, or the game, is from before 5.67 (points_scale 1, migration 0559): its numbers are in steps, and come out in points (formats/scale.js). One somebody chose is as many times
// bigger as everything else, so it means what it did. What a play of an advantage pays changed at the same time (moment-worth.js CANCELS): one that cancelled votes and a play for nothing are
// told from what the app had started them at, and somebody's own number for cancelling votes is what it's still worth when nobody was saved, and the least of what it is when somebody was.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of db/ */
const { cancelsAt, momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { reviewScores, parseScoresAnswer } = require("../src/lib/game/formats/rulebook-scores.js");
const { ERAS } = require("../src/lib/game/formats/moment-worth.js");
const { SCALE, scaled, scaledTable } = require("../src/lib/game/formats/scale.js");

/** From here an answer's built moments are priced by their kind, so its numbers are one of the releases' since. */
const BY_KIND = new Date("2026-12-30T00:00:00Z");
/** What the moments a vote by role makes started at before 2026-12-30's second pass: a game made with the whole table has them. */
const STARTED_AT = { CaughtAt: 3, FooledAt: 1, TurnedAt: 0, Recruited: 3 };
/** What a built-in's own event started at before 5.67, where that isn't what it does now in steps: a game made with the whole table has it. */
const FORMATS_HAD = {
  idolPlayed: 1, idolFound: 2, wentOnJourney: 1, individualImmunity: { exclusive: 3, shared: 4 }, challengeRunnerUp: { exclusive: 1.5, shared: 2 }, challengeThird: 1, rewardWin: { exclusive: 1, shared: 1.5 },
  votedWithMajority: { exclusive: 0.5, shared: 1 }, zeroVotesSafe: { exclusive: 0.5, shared: 1 }, survivedVotes: 1.5, advantageTargeted: -0.5, votedAgainstMajority: 0, votedOut: -3, quit: -5, wonFireMaking: 2, lostFireMaking: -1,
  finalist: { exclusive: 2, shared: 3 }, soleSurvivor: { exclusive: 1, shared: 3 }, juryVote: { exclusive: 0.5, shared: 1 }, zeroJuryVotes: { exclusive: -2, shared: -3 },
};
/** Chosen by a person, for good (rulebook-schema.js momentNotes.fixed). */
const isFixed = (blocks, id) => !!(isObj(blocks.momentNotes) && blocks.momentNotes[id] && blocks.momentNotes[id].fixed);
/** Every how-often a built moment can have been counted at when it was priced: nobody kept what the counts were that day. */
const OFTENS = [{ episodes: 100, times: 100 }, { episodes: 100, times: 40 }, { episodes: 100, times: 5 }];

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);

async function momentCounts(db, seasonId) {
  if (!seasonId) return {};
  const { rows: seasons } = await db.query(
    `SELECT ss.id, r.blocks, r.aliases FROM show_seasons ss JOIN show_seasons me ON me.show_id = ss.show_id AND ss.season_number <= me.season_number
       JOIN rulebooks r ON r.id = ss.rulebook_id WHERE me.id = $1 AND r.blocks IS NOT NULL`,
    [seasonId]
  );
  const { rows: facts } = await db.query(
    "SELECT season_id, episode_number AS n, array_agg(DISTINCT event_type) FILTER (WHERE kind = 'event') AS events FROM season_decisions WHERE season_id = ANY($1::uuid[]) AND status = 'accepted' GROUP BY 1, 2",
    [seasons.map((s) => s.id)]
  );
  const secret = (b) => list(b.twists).some((t) => isObj(t) && t.type === "secretRole");
  const { rows: did } = seasons.some((s) => secret(s.blocks))
    ? await db.query(
        `SELECT d.season_id, d.event_type AS type, count(*)::int AS people,
                count(*) FILTER (WHERE EXISTS (SELECT 1 FROM season_decisions r WHERE r.season_id = d.season_id AND r.castaway_name = d.castaway_name AND r.kind = 'role' AND r.status = 'accepted' AND r.episode_number <= d.episode_number))::int AS hidden
           FROM season_decisions d WHERE d.season_id = ANY($1::uuid[]) AND d.status = 'accepted' AND d.kind = 'event' GROUP BY 1, 2`,
        [seasons.filter((s) => secret(s.blocks)).map((s) => s.id)]
      )
    : { rows: [] };
  const out = {};
  for (const s of seasons) {
    const episodes = facts.filter((f) => f.season_id === s.id).map((f) => new Set(list(f.events)));
    // Ways out, turning and the like aren't recorded as moments, so how often they happen is what their kind says.
    for (const m of momentsFor(s.blocks)) {
      const key = (s.aliases && s.aliases.events && s.aliases.events[m.id]) || m.id;
      const c = (out[m.id] ??= { episodes: 0, times: 0 });
      c.episodes += episodes.length;
      c.times += episodes.filter((e) => e.has(key)).length;
      const by = did.find((d) => d.season_id === s.id && d.type === key);
      if (!by) continue;
      c.people = (c.people ?? 0) + by.people;
      c.hidden = (c.hidden ?? 0) + by.hidden;
    }
  }
  return out;
}

async function answersFor(db, rulebook) {
  const answers = [];
  let at = rulebook;
  let before = null;
  for (let i = 0; at && i < 10; i++) {
    const { rows } = await db.query(
      `SELECT answer, created_at AS at, points_scale AS "unitsIn" FROM rulebook_answers WHERE rulebook_id = $1 AND kind = 'scores' AND ($2::timestamptz IS NULL OR created_at <= $2) ORDER BY created_at DESC`,
      [at.id, before]
    );
    answers.push(...rows.map((r) => ({ answer: r.answer, at: r.at, unitsIn: r.unitsIn })));
    if (at.parentKind !== "rulebook" || !at.parentId) break;
    // (What it was made from had by then: one answered since never reached it.)
    const { rows: up } = await db.query(
      'SELECT p.id, p.parent_kind AS "parentKind", p.parent_id AS "parentId", me.created_at AS by FROM rulebooks me JOIN rulebooks p ON p.id = $1 WHERE me.id = $2',
      [at.parentId, at.id]
    );
    before = up[0] ? new Date(Math.min(up[0].by, before ?? up[0].by)) : before;
    at = up[0];
  }
  // (The oldest first, so the last one asked has the last word.)
  return answers.reverse();
}

async function beforeOurs(db, rulebook) {
  const { rows } = await db.query(
    `SELECT text, user_id AS "userId", undo->'blocks' AS blocks FROM admin_changes
      WHERE entity = 'rulebook' AND entity_id = $1 AND undo->>'type' = 'rulebookBase' AND created_at >= $2 ORDER BY created_at DESC, id DESC`,
    [String(rulebook.id), BY_KIND]
  );
  const now = isObj(rulebook.blocks.points) ? rulebook.blocks.points : {};
  const was = rows.map((r) => (isObj(r.blocks) && isObj(r.blocks.points) ? r.blocks.points : {}));
  const ours = rows.map((r) => r.userId === null && String(r.text).startsWith("What scores:"));
  const points = { ...now };
  const known = (v) => JSON.stringify(v === undefined ? null : halves(v));
  // Back from today, one change at a time: ours is taken back, and somebody's own number is where it stops.
  for (const id of new Set([now, ...was].flatMap((p) => Object.keys(p)))) {
    if (isFixed(rulebook.blocks, id)) continue;
    let v = now[id];
    for (let i = 0; i < rows.length; i++) {
      if (known(was[i][id]) === known(v)) continue;
      if (!ours[i]) break;
      v = was[i][id];
    }
    if (v === undefined) delete points[id];
    else points[id] = v;
  }
  return { blocks: ours.includes(true) ? { ...rulebook.blocks, points } : rulebook.blocks, gave: was };
}

/** An answer's scores by the ids `moments` have, what it added among them (it may have been given another id going in). `by`: a price per unit is a number of its own, as many times over. */
function scoresIn(answer, moments, by = 1) {
  let a;
  try {
    a = parseScoresAnswer(answer);
  } catch {
    return null;
  }
  const scores = { ...(isObj(a.scores) ? a.scores : {}) };
  const said = (l) => String(l || "").trim().toLowerCase();
  for (const x of list(a.add)) {
    const m = isObj(x) && moments.find((y) => y.custom && (y.id === x.id || said(y.label) === said(x.label)));
    if (m && !scores[m.id]) scores[m.id] = x;
  }
  if (by !== 1) for (const [id, x] of Object.entries(scores)) if (isObj(x) && x.rung === "perUnit" && Number.isFinite(Number(x.points))) scores[id] = { ...x, points: scaled(Number(x.points), by) };
  return scores;
}

const halves = (v) => (isObj(v) ? [v.exclusive, v.shared] : [v, v]);
/** `is`: the number a moment has; `gave`: what an answer came to. One number for both kinds of league is how a price was written until the two halves came (November 2026). */
const same = (gave, is) => halves(gave).join() === halves(is).join() || (halves(is)[0] === halves(is)[1] && halves(is)[0] === halves(gave)[0]);

/** What each twist that cancels votes calls its moments: { played, cancelled, saved }. */
const plays = (blocks) => list(blocks.twists).filter((t) => cancelsAt(t, blocks)).map((t) => ({ played: `${t.id}Played`, cancelled: `${t.id}CancelledVotes`, saved: `${t.id}SavedFromVote` }));

/** A table in steps, in points. `apps(id, v)`: the app gave it that number, so a play's goes back to what it starts at now; `name`: what the table calls a moment. */
function inPoints(points, blocks, apps, name = (id) => id) {
  const out = scaledTable(points);
  for (const p of plays(blocks)) {
    const [played, cancelled, saved] = [name(p.played), name(p.cancelled), name(p.saved)];
    if (played in points && apps(p.played, points[played])) delete out[played];
    if (!(cancelled in points)) continue;
    if (apps(p.cancelled, points[cancelled])) delete out[cancelled];
    else if (!(saved in points)) {
      const [start, own] = [halves(momentsFor({ ...blocks, points: {} }).find((m) => m.id === p.saved)?.defaultPoints ?? 0), halves(out[cancelled])];
      const [exclusive, shared] = [0, 1].map((i) => Math.max(start[i], own[i]));
      out[saved] = exclusive === shared ? exclusive : { exclusive, shared };
    }
  }
  return out;
}

function repriced(blocks, answers, counts, { steps = false } = {}) {
  const moments = momentsFor(blocks);
  const points = isObj(blocks.points) ? blocks.points : {};
  const started = steps ? new Map(momentsFor({ ...blocks, points: {} }, { includeOff: true, asWas: true }).map((m) => [m.id, m.defaultPoints])) : null;
  const whole = () => ({ blocks: steps && Object.keys(points).length ? { ...blocks, points: inPoints(points, blocks, (id, v) => started.has(id) && same(started.get(id), v)) } : blocks, moved: [], kept: [] });
  const given = [];
  const lately = [];
  // What each said, as it was then; and as points are now, for what they come to.
  const now = [];
  for (const a of answers) {
    const [text, unitsIn] = isObj(a) && "answer" in a ? [a.answer, a.unitsIn ?? 1] : [a, 1];
    const scores = scoresIn(text, moments, (steps ? 1 : SCALE) / unitsIn);
    if (!scores) continue;
    given.push(scores);
    now.push(steps ? scoresIn(text, moments, SCALE / unitsIn) : scores);
    lately.push(isObj(a) && a.at !== undefined && new Date(a.at) >= BY_KIND);
  }
  if (blocks.kind === "sport") return { blocks, moved: [], kept: [] };
  if (!given.length && Object.keys(points).length) return whole();
  // Every number an answer would have given each moment: on top of what it brings along, and whole (as it was before that was taken off).
  const were = given.map((scores, i) => {
    const out = new Map();
    const read = (opts) => reviewScores({ scores }, blocks, opts).rows.filter((r) => r.rung).forEach((r) => out.set(r.id, [...(out.get(r.id) ?? []), { exclusive: r.after, shared: r.afterShared }, r.outcome]));
    if (!steps) for (const c of [counts, null, ...OFTENS.map((o) => Object.fromEntries(moments.map((m) => [m.id, o])))]) read({ counts: c });
    else if (!lately[i]) read({ asWas: true });
    else for (const asWas of ERAS) for (const c of [counts, null, ...OFTENS.map((o) => Object.fromEntries(moments.map((m) => [m.id, o])))]) read({ asWas, counts: c });
    return out;
  });
  const has = (id) => Object.prototype.hasOwnProperty.call(points, id);
  const theirs = moments.filter((m) => has(m.id) && !isFixed(blocks, m.id) && !were.some((w) => w.has(m.id) && w.get(m.id).some((v) => v !== undefined && same(v, points[m.id]))));
  // An answer that gave most of a list's numbers priced it; one whose numbers are mostly not in it didn't, whatever the list was made from: written by hand, whole.
  if (theirs.length > moments.filter((m) => has(m.id)).length / 2) return whole();
  const settled = Object.fromEntries(theirs.map((m) => [m.id, "used"]));
  const chose = new Set([...theirs, ...moments.filter((m) => isFixed(blocks, m.id))].map((m) => m.id));
  const on = steps ? { ...blocks, points: inPoints(points, blocks, (id, v) => !chose.has(id) || same(started.get(id), v)) } : blocks;
  const review = reviewScores({ scores: Object.assign({}, ...now) }, on, { settled, counts });
  const next = { ...(on.points ?? {}) };
  const moved = [];
  for (const r of review.rows) {
    if (!r.changed || r.drop || !r.rung) continue;
    next[r.id] = review.blocks.points[r.id];
    moved.push({ id: r.id, label: r.label, before: moments.find((m) => m.id === r.id).defaultPoints, after: next[r.id] });
  }
  return { blocks: moved.length || steps ? { ...blocks, points: next } : blocks, moved, kept: theirs.filter((m) => m.id in next).map((m) => ({ id: m.id, label: m.label, points: next[m.id] })) };
}

/**
 * Whether a game's own points (settings.eventPoints) have a number somebody chose: one that's none of what the app itself has ever put in a game for that moment. A game made before
 * points followed the show was given the whole table it was made with, which isn't choosing. `was`: the list's numbers before it was priced again, every table it's had; `formats`: the shows' own.
 * With `steps`, the game's numbers and every table in `was` are from before points were scaled, and `blocks` is the list as it was then.
 */
function gamesOwn(own, blocks, was, formats, { steps = false } = {}) {
  const given = givenBy(blocks, was, formats, { steps });
  return Object.entries(own || {}).some(([id, n]) => !(given.get(id) && given.get(id).has(n)));
}

/** Every number the app itself has ever put in a game for each moment: Map id -> Set. */
function givenBy(blocks, was, formats, { steps = false } = {}) {
  const given = new Map();
  const add = (id, v) => {
    if (!given.has(id)) given.set(id, new Set());
    for (const n of halves(v)) if (typeof n === "number") given.get(id).add(n);
  };
  for (const points of [{}, ...(Array.isArray(was) ? was : [was]), blocks.points].map((p) => p || {})) for (const m of momentsFor({ ...blocks, points }, { includeOff: true, asWas: steps })) add(m.id, m.defaultPoints);
  if (steps) for (const m of momentsFor(blocks, { includeOff: true })) for (const [kind, n] of Object.entries(STARTED_AT)) if (m.from && m.from.twist && m.id.slice(m.from.twist.length).startsWith(kind)) add(m.id, n);
  for (const f of formats) for (const e of f.events) add(e.id, scaled(e.defaultPoints, steps && f.id !== "sport" ? 1 / SCALE : 1));
  if (steps) for (const [id, n] of Object.entries(FORMATS_HAD)) add(id, n);
  return given;
}

/** A game's own points somebody chose, from steps to points. `given`: givenBy's; `aliases`: what its list calls its moments (rulebooks.aliases). */
const gameInPoints = (own, blocks, given, aliases) => {
  const name = (id) => aliases?.events?.[id] ?? id;
  return inPoints(own, blocks, (id, v) => !!given.get(name(id))?.has(v) || !!given.get(id)?.has(v), name);
};

module.exports = { momentCounts, answersFor, beforeOurs, repriced, gamesOwn, givenBy, gameInPoints };
