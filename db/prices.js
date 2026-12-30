// What a rulebook's moments are worth, put right by itself (the user, 2026-12-30): the lists that were priced before a built moment stood on a rung of ours
// (formats/moment-worth.js), priced again the way a new one is, and never a number somebody chose.
//
//   momentCounts(db, seasonId)   how often each of a season's moments has really happened: over its own episodes with results and the show's earlier seasons',
//                                { <moment id>: { episodes, times } }, for reviewScores' `counts`. Read when a list is priced or priced again, never on its own,
//                                so a season being played keeps its prices.
//   repriced(blocks, answers, counts)   a list's new prices -> { blocks, moved: [{ id, label, before, after }], kept: [{ id, label, points }] }
//   gamesOwn(own, blocks, was, formats)   whether somebody chose a game's own points
//   answersFor(db, rulebook)     what its prices could have come from: every What scores answer it was given, or a rulebook it was made from had been given by then
//
// Whose a number is: the rulebook doesn't say, so it's worked out. It's the app's own when the list has no number for the moment (what its kind starts at), or when it's what
// an answer it was given comes to (asWas: the arithmetic of the time). Anything else is somebody's, and stays. A list with numbers of its own that no
// answer ever priced (the ones the app ships written by hand, Survivor's and every season made from it) is somebody's whole.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of db/ */
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { reviewScores, parseScoresAnswer } = require("../src/lib/game/formats/rulebook-scores.js");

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
  const out = {};
  for (const s of seasons) {
    const episodes = facts.filter((f) => f.season_id === s.id).map((f) => new Set(list(f.events)));
    // Ways out, turning and the like aren't recorded as moments, so how often they happen is what their kind says.
    for (const m of momentsFor(s.blocks)) {
      const key = (s.aliases && s.aliases.events && s.aliases.events[m.id]) || m.id;
      const c = (out[m.id] ??= { episodes: 0, times: 0 });
      c.episodes += episodes.length;
      c.times += episodes.filter((e) => e.has(key)).length;
    }
  }
  return out;
}

async function answersFor(db, rulebook) {
  const answers = [];
  let at = rulebook;
  let before = null;
  for (let i = 0; at && i < 10; i++) {
    const { rows } = await db.query("SELECT answer FROM rulebook_answers WHERE rulebook_id = $1 AND kind = 'scores' AND ($2::timestamptz IS NULL OR created_at <= $2) ORDER BY created_at DESC", [at.id, before]);
    answers.push(...rows.map((r) => r.answer));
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

/** An answer's scores by the ids `moments` have, what it added among them (it may have been given another id going in). */
function scoresIn(answer, moments) {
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
  return scores;
}

const halves = (v) => (isObj(v) ? [v.exclusive, v.shared] : [v, v]);
/** `is`: the number a moment has; `gave`: what an answer came to. One number for both kinds of league is how a price was written until the two halves came (November 2026). */
const same = (gave, is) => halves(gave).join() === halves(is).join() || (halves(is)[0] === halves(is)[1] && halves(is)[0] === halves(gave)[0]);

function repriced(blocks, answers, counts) {
  const none = { blocks, moved: [], kept: [] };
  const moments = momentsFor(blocks);
  const given = answers.map((a) => scoresIn(a, moments)).filter(Boolean);
  const points = isObj(blocks.points) ? blocks.points : {};
  if (blocks.kind === "sport" || (!given.length && Object.keys(points).length)) return none;
  // Every number an answer would have given each moment: on top of what it brings along, and whole (as it was before that was taken off).
  const were = given.map((scores) => new Map(reviewScores({ scores }, blocks, { asWas: true }).rows.filter((r) => r.rung).map((r) => [r.id, [{ exclusive: r.after, shared: r.afterShared }, r.outcome]])));
  const has = (id) => Object.prototype.hasOwnProperty.call(points, id);
  const theirs = moments.filter((m) => has(m.id) && !were.some((w) => w.has(m.id) && w.get(m.id).some((v) => v !== undefined && same(v, points[m.id]))));
  // An answer that gave most of a list's numbers priced it; one whose numbers are mostly not in it didn't, whatever the list was made from: written by hand, whole.
  if (theirs.length > moments.filter((m) => has(m.id)).length / 2) return none;
  const settled = Object.fromEntries(theirs.map((m) => [m.id, "used"]));
  const review = reviewScores({ scores: Object.assign({}, ...given) }, blocks, { settled, counts });
  const next = { ...points };
  const moved = [];
  for (const r of review.rows) {
    if (!r.changed || r.drop || !r.rung) continue;
    next[r.id] = review.blocks.points[r.id];
    moved.push({ id: r.id, label: r.label, before: moments.find((m) => m.id === r.id).defaultPoints, after: next[r.id] });
  }
  return { blocks: moved.length ? { ...blocks, points: next } : blocks, moved, kept: theirs.map((m) => ({ id: m.id, label: m.label, points: points[m.id] })) };
}

/**
 * Whether a game's own points (settings.eventPoints) have a number somebody chose: one that's none of what the app itself has ever put in a game for that moment. A game made before
 * points followed the show was given the whole table it was made with, which isn't choosing. `was`: the list's numbers before it was priced again; `formats`: the shows' own.
 */
function gamesOwn(own, blocks, was, formats) {
  const given = new Map();
  const add = (id, v) => {
    if (!given.has(id)) given.set(id, new Set());
    for (const n of halves(v)) if (typeof n === "number") given.get(id).add(n);
  };
  for (const points of [{}, was || {}, blocks.points || {}]) for (const m of momentsFor({ ...blocks, points }, { includeOff: true })) add(m.id, m.defaultPoints);
  for (const f of formats) for (const e of f.events) add(e.id, e.defaultPoints);
  return Object.entries(own || {}).some(([id, n]) => !(given.get(id) && given.get(id).has(n)));
}

module.exports = { momentCounts, answersFor, repriced, gamesOwn };
