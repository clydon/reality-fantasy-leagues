// What a rulebook's moments are worth, put right by itself (the user, 2026-12-30): the lists that were priced before a built moment stood on a rung of ours
// (formats/moment-worth.js), priced again the way a new one is, and never a number somebody chose.
//
//   momentCounts(db, seasonId)   how often each of a season's moments has really happened: over its own episodes with results and the show's earlier seasons',
//                                { <moment id>: { episodes, times } }, and on a show with a secret role how many did it and had the role by then ({ people, hidden }), for reviewScores' `counts`. Read when a list is priced or priced again, never on its own,
//                                so a season being played keeps its prices.
//   repriced(blocks, answers, counts)   a list's new prices -> { blocks, moved: [{ id, label, before, after }], kept: [{ id, label, points }] }
//   gamesOwn(own, blocks, was, formats)   whether somebody chose a game's own points
//   answersFor(db, rulebook)     what its prices could have come from: every What scores answer it was given, or a rulebook it was made from had been given by then,
//                                [{ answer, at }]
//   beforeOurs(db, rulebook)     the list as it was before the app priced it again by itself, however many times it has -> { blocks, gave: [every table of numbers it had on the way] }
//
// Whose a number is: the rulebook doesn't say, so it's worked out. It's the app's own when the list has no number for the moment (what its kind starts at), or when it's what
// an answer it was given comes to (asWas: the arithmetic of the time). Anything else is somebody's, and stays. A list with numbers of its own that no
// answer ever priced (the ones the app ships written by hand, Survivor's and every season made from it) is somebody's whole.
//
// A list gone over before is judged as it was before that (beforeOurs), so it ends the same whether an earlier pass ever got to it or not.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of db/ */
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { reviewScores, parseScoresAnswer } = require("../src/lib/game/formats/rulebook-scores.js");
const { ERAS } = require("../src/lib/game/formats/moment-worth.js");

/** From here an answer's built moments are priced by their kind, so its numbers are one of the releases' since. */
const BY_KIND = new Date("2026-12-30T00:00:00Z");
/** What the moments a vote by role makes started at before 2026-12-30's second pass: a game made with the whole table has them. */
const STARTED_AT = { CaughtAt: 3, FooledAt: 1, TurnedAt: 0, Recruited: 3 };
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
    const { rows } = await db.query("SELECT answer, created_at AS at FROM rulebook_answers WHERE rulebook_id = $1 AND kind = 'scores' AND ($2::timestamptz IS NULL OR created_at <= $2) ORDER BY created_at DESC", [at.id, before]);
    answers.push(...rows.map((r) => ({ answer: r.answer, at: r.at })));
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
  const given = [];
  const lately = [];
  for (const a of answers) {
    const scores = scoresIn(isObj(a) && "answer" in a ? a.answer : a, moments);
    if (!scores) continue;
    given.push(scores);
    lately.push(isObj(a) && a.at !== undefined && new Date(a.at) >= BY_KIND);
  }
  const points = isObj(blocks.points) ? blocks.points : {};
  if (blocks.kind === "sport" || (!given.length && Object.keys(points).length)) return none;
  // Every number an answer would have given each moment: on top of what it brings along, and whole (as it was before that was taken off).
  const were = given.map((scores, i) => {
    const out = new Map();
    const read = (opts) => reviewScores({ scores }, blocks, opts).rows.filter((r) => r.rung).forEach((r) => out.set(r.id, [...(out.get(r.id) ?? []), { exclusive: r.after, shared: r.afterShared }, r.outcome]));
    if (!lately[i]) read({ asWas: true });
    else for (const asWas of [...ERAS, false]) for (const c of [counts, null, ...OFTENS.map((o) => Object.fromEntries(moments.map((m) => [m.id, o])))]) read({ asWas, counts: c });
    return out;
  });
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
 * points followed the show was given the whole table it was made with, which isn't choosing. `was`: the list's numbers before it was priced again, every table it's had; `formats`: the shows' own.
 */
function gamesOwn(own, blocks, was, formats) {
  const given = new Map();
  const add = (id, v) => {
    if (!given.has(id)) given.set(id, new Set());
    for (const n of halves(v)) if (typeof n === "number") given.get(id).add(n);
  };
  for (const points of [{}, ...(Array.isArray(was) ? was : [was]), blocks.points].map((p) => p || {})) for (const m of momentsFor({ ...blocks, points }, { includeOff: true })) add(m.id, m.defaultPoints);
  for (const m of momentsFor(blocks, { includeOff: true })) for (const [kind, n] of Object.entries(STARTED_AT)) if (m.from && m.from.twist && m.id.slice(m.from.twist.length).startsWith(kind)) add(m.id, n);
  for (const f of formats) for (const e of f.events) add(e.id, e.defaultPoints);
  return Object.entries(own || {}).some(([id, n]) => !(given.get(id) && given.get(id).has(n)));
}

module.exports = { momentCounts, answersFor, beforeOurs, repriced, gamesOwn };
