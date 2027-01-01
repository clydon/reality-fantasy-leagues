// Grading a game's questions (docs/PLAN-start-a-game-gpt.md steps A4 and A6): how each question in a spec's `ask` stands, from
// what the game's results say, and what each answer earns. Pure, like ./schema.js: state-logic.js's AnswerLogic builds the facts
// from a league's state as its viewer sees it (the spoiler guard's view, so nothing past their mark is graded), and calls
// these; the server reads the answers (game_answers, or a draft's finale predictions in its state) and hands them over.
//
//   facts = {
//     from, to      the game's span: its first episode (null while it waits for its phase) and its last (null: the season's end)
//     over          the game is over (its season is, or its span's last episode has results)
//     episodes      Map: episode number -> { out, events, who, in, groups, roles } for the game's own episodes with results.
//                   out: who went home (castaway ids; the winner leaving by winning isn't going home), [] when nobody did,
//                   back: who came back into the game in it and was still in at its end (absent where nobody was),
//                   ways: Map castaway id -> how each of them left (the exit's own name), for a question that counts some ways,
//                   null while it isn't in; once the full results are in (null before): events, Map moment id -> how many
//                   times it happened, who, Map moment id -> Map castaway id -> how many times it happened to them (a per-unit
//                   moment's units: a couple's judges' points), and roles, Map castaway id -> their secret role as of it (a
//                   show with roles; else empty); in: who was still in at its start; groups: Map castaway id -> the group
//                   (tribe id) they were on in it, after any swap it recorded, or null. B0 (PLAN-create-a-game.md): votedOut,
//                   who was voted out in it (a way out the format's votes cause), in the results' order ([] when nobody was;
//                   the first is "the next one voted out", the user's rule of 2026-12-07); votesAgainst, Map castaway id -> the
//                   votes against them there, from research's vote record when it's sure and names the same people voted out
//                   (null when it isn't; left out while there's no record)
//     winner        the season's winner (castaway id), or null
//     ended         the season is over
//     order         everyone by where they finished, the winner first, once the season is over (null before)
//     names         Map castaway id -> name (a choice's options are matched to names)
//     groupNames    Map group id -> name (a choice's options are matched to them too)
//     phases        (A7) Map phase id -> the episode it started, for each phase whose start the viewer has seen
//     windows       (A7) the game's later phase windows, in order: [{ phase, at (where it opens), from (its phase's start) }]
//     seen          (A7) the last episode the viewer has seen with results
//     startIn       (A8) who was in at the game's first episode (a pairs question's pairs are drawn from them)
//     jury          (A8) the finalists' jury votes, once the season is over (null before)
//     endedAt       (A11 part 2b) the episode the season ended in (the winner's), or null
//     formatGroups  (F3 part 2) Map episode -> the groups a group question asked each episode reads from the format's state over
//                   time, on a season played in pairs the league doesn't hold (format-timeline.js groupFacts: offered at the
//                   lock, each person's, whether that was sure, and how the episode was played); the server's, never the state's
//     trivia        (A13) Map episode -> the trivia key of the round before it: [{ id, answer }] (and what the server shows of
//                   each), the questions the bot's trivia research wrote after the episode before and a second ask passed, less
//                   any pulled (two flags, or an admin's); a round with none has no entry. The server's (answer-points.ts
//                   triviaKeyFor), never the state's: without it, a trivia question waits
//     see           (docs/PLAN-story-games.md) Map episode -> its questions: [{ id, right: [choices] | null, points }] (null: still open, or
//                   an episode the viewer hasn't seen), as the league has them (its couch's word first: story-key.ts storyKeyFor). The
//                   server's, never the state's: without it, they wait
//     episodeFacts  (A13 part 2) Map episode -> each episode fact research said about it (formats/episode-facts.js outcomeOf:
//                   { state: 'who', who } | 'outside' | 'none' | 'unsure'), for each episode research has stored its answer for
//                   (one without the facts section: 'unsure', research didn't say); the server's (episode-facts.ts
//                   episodeFactsFor), never the state's: without it, a fact question waits
//     games         (L1 part 4b) Map episode -> its game as of the viewer's moment, a sport's (src/lib/sports/spec.ts gameFacts:
//                   { status: pre | in | final | off, sides: [{ id, score }], lines: { id: stats }, teams: { id: team id },
//                   places?: { id: place } a field's, placed?: the stats that are places, bouts?: { id: { sides, winner, outcome, main } } a card's): the server's
//                   from a stored final, the phone's from the poller's stateAt(t); without it, a sports question waits
//     unsureMoments (G1 part 4) Map episode -> Set of the moments a season added (formats/added-moments.js) research couldn't
//                   settle in it (nobody's answer yes, not everyone's no), and every episode before the one it was first asked
//                   about; the server's (added-moments.ts unsureMomentsFor), never the state's: a question on one is void there
//     bot           (A14 part 2) Map 'question|episode' (the window's key: 0 asked once) -> the bot's own call on a question played
//                   against it (q.beat), for each window whose lock has passed and the bot called (bot_calls); the server's
//                   (answer-points.ts botCallsFor), never the state's: without it, a question played against the bot waits
//     couch         (B0, PLAN-create-a-game.md) Map 'question|episode' (0 asked once) -> the couch's word on a question it settles
//                   ({ answer }: whoever runs the game said it, or two of the couch agree, couch-word.js), for each window it's
//                   settled; the server's (couch-words.ts couchWordsFor), never the state's: without it, it waits
//     outside       (A14 part 7) Map episode -> each outside number asked of it, by its key (schema.js outsideKey: 'tvmaze:rating:7'):
//                   { state: 'value', value } once it's read and stored, { state: 'none', why } when the source had none by its
//                   moment, { state: 'pending' } before; the server's (outside-numbers.ts outsideNumbersFor), never the state's:
//                   without it, an outside number waits
//   }
//   and each episode's `points` (A8): each person's points in it by the game's rules, once its full results are in
//
// A question's window (A7): asked once, the game's episodes; asked each, its episode (and, over N, the next N - 1); every N,
// the run of N from the one it opens at; by phase, from the one it opens at to where the next phase's opens (once the viewer
// has seen that phase begin). Its answers' key is the episode it opens at (0 asked once). It settles once every episode of it
// has its results (and its end is known).
//
//   verdictOf(q, episode, facts, answers)  { state: 'waiting' } | { state: 'off', why } | { state: 'known', right, value?, groups?,
//                                 each? } (right: the right answers: castaway ids, 'yes'/'no', 'over'/'under', options; value: a
//                                 count; groups: the groups the right people were on, for a group answer; each: a question about
//                                 each person's own verdicts, by castaway id). `answers` (A14 part 1): the window's answers that
//                                 settle a question the players settle ([{ playerId, answer }]: its own, or its `of` question's;
//                                 left out, none), with what each said and how many (`tally`); every other question ignores them
//   pointsFor(q, verdict, answers) Map playerId -> points, for one question's answers ([{ playerId, answer }]) on one
//                                 episode (a number answer is the closest's, so they're graded together)
//   windowPoints(q, v, answers, facts, { worth, bot })  the same with A9's ways of combining: a pot split between everyone right,
//                                 only the only right one, a rollover's jackpot (worth), a shrinking call (each answer's late,
//                                 changes); A14 part 2, a question played against the bot: `bot`, its call on the window (beatUnits)
//   botRight(q, v, call, answers, facts)  whether the bot's call on a window was right (A14 part 2; null: not settled, void, none)
//   allRight(legs, facts)         who's right on every leg of a parlay in one window (A9)
//   factsThrough(facts, k)        the facts as they stood once episode k was in (A11 part 2b's walk)
//   answerProblem(q, value, faces) why an answer can't be given (null: it can), faces: who (or which groups) it can name
//   heldStakes(qs, answers, verdicts, me, bank)  someone's stakes still to settle, by window
//   stakeMost / stakeParts(points, held, key, staking, bank, covered)  the most a stake can be in a window (and what it's made of).
//                                 Round e3b: beside a bank with bonus bets or a limit an episode, the wallet's room (../wallet): the
//                                 episode's bonus bets, then the bank up to the limit
//   lostStakes(q, v, answers), bonusCover(lost, bank), bonusCovered(earned, me)  round e3b's bonus bets: a window's losing stakes,
//                                 what an episode's bonus bets cover of them (the grade's line), and what they've covered so far
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ./schema.js */
const { YES_NO, NAMES, NUMBERS, optionRange, isBeat, ODDS, ticketOf, isCardLine, cardMoment, cardWaiting, outsideKey, LINE_GAME, drawsOnBank, fullSpec, isCalls, isTrivia, isSee, BONUS_LINE, splitBet, MAX_PAIRS } = require('./schema.js');
// C2 part 3 (docs/PLAN-start-a-game-gpt.md track C): a window's points are the scoring sequence's lines and combines; the grading
// (which answers are right, and how many right ones each has) is here.
const Seq = require('../sequence/index.js');
// L4 part 2: a bracket's draw, its answers' check and their points.
const Bracket = require('../sequence/bracket.js');
// Round e3b: a bank's arithmetic (bonus bets each episode, the most from the bank each episode) is the wallet's.
const Wallet = require('../wallet/index.js');
const Likely = require('../likely.js');
const { statLine } = require('../sequence/stats.js');
const { withLeft } = require('../awards/ballot.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const WAITING = Object.freeze({ state: 'waiting' });
const off = (why, sat) => ({ state: 'off', why, ...(sat ? { sat } : {}) });
function known(right, value, groups) {
  const v = { state: 'known', right };
  if (value !== undefined) v.value = value;
  // Only when someone right was on a group: a show without groups reads as it always did.
  if (groups && groups.length) v.groups = groups;
  return v;
}
const norm = (s) => String(s == null ? '' : s).trim().toLowerCase();
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ORDINAL = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const NOBODY = "It didn't happen";
/** A named player who never got into the game (lane 6 part 63): the screens name them from the verdict's `sat`. */
const SAT = "Who it's about didn't play: it doesn't count either way";
/** B0 (PLAN-create-a-game.md): whom a question about a moment counts in an episode: one person (settle.who), or the first one voted
 *  out there (settle.about 'votedOut', the user's rule of 2026-12-07: on a double boot the first; nobody voted out, void). Null:
 *  everyone, as the moment's count is. { ids } or an off verdict. */
function aboutWhom(st, e) {
  if (st.who !== undefined) return inAt(e).includes(st.who) ? { ids: [st.who] } : off('They had gone home');
  if (st.about === 'votedOut') {
    const out = Array.isArray(e.votedOut) ? e.votedOut : [];
    return out.length ? { ids: [out[0]] } : off('Nobody was voted out');
  }
  return null;
}
/** Who went home in an episode as a question counts it: everyone who did, or (settle.ways, docs/PLAN-at-risk.md) only those who left
 *  one of its ways (e.ways: each one's exit; someone with none recorded left none of them). */
const goneIn = (st, e) => (Array.isArray(st.ways) ? e.out.filter((id) => e.ways instanceof Map && st.ways.includes(e.ways.get(id))) : e.out);
/** "Nobody went home", or "Nobody was banished" for a question that counts one way out. */
const nobodyWent = (st) => (Array.isArray(st.ways) ? `Nobody was ${st.ways.map((x) => String(x).toLowerCase()).join(' or ')}` : 'Nobody went home');
/** B0 (PLAN-create-a-game.md): a question the couch's word settles, by facts.couch (the server's, couch-words.ts: couch-word.js's
 *  rule worked out for the window): known once settled, waiting until then ({ void }, a window a later rule voids). A person's
 *  answer is their id, a yes or no 'yes'/'no', a choice its option, a number or an over/under's count a number. */
function couchVerdict(q, episode, facts) {
  const key = `${q.id}|${q.asked === 'once' ? 0 : episode}`;
  const w = facts && facts.couch instanceof Map ? facts.couch.get(key) : undefined;
  if (!w) return WAITING;
  if (w.void) return off(typeof w.void === 'string' ? w.void : "The couch didn't settle it");
  if (q.answer === 'number' || q.answer === 'overUnder') return Number.isFinite(w.answer) ? known([], w.answer) : off("The couch didn't say a number");
  return w.answer === undefined || w.answer === null ? WAITING : known([w.answer]);
}
/** B0: the votes cast at an episode's votes (settle { by: 'results', take: 'votes' }), once its results say who went home, by
 *  research's sure record (votesAgainst): everyone's added up, against one person, or against the next one voted out (aboutWhom).
 *  A record that isn't sure, or nobody voted out on a question about the next one, voids it (no points either way); no record yet
 *  waits, until its full results are in. */
function votesVerdict(st, e) {
  if (!e || e.out === null) return WAITING;
  const whose = aboutWhom(st, e);
  if (whose && whose.state === 'off') return whose;
  if (e.votesAgainst === undefined) return e.events === null ? WAITING : off('Research recorded no votes');
  if (!(e.votesAgainst instanceof Map)) return off("Research's votes don't add up");
  const ids = whose ? whose.ids : [...e.votesAgainst.keys()];
  return known([], ids.reduce((n, id) => n + (e.votesAgainst.get(id) || 0), 0));
}
/** L4 part 1a: a draw, the answer a question that takes one (`draw: true`) has right on a tie: never a team's id. */
const DRAW = 'draw';

/** The game's episodes from its start, in order, as far as its results go (to its end once it's over). */
function spanEpisodes(facts) {
  if (facts.from === null) return [];
  const known = [...facts.episodes.keys()];
  const last = facts.to !== null ? facts.to : known.length ? Math.max(...known) : facts.from - 1;
  const out = [];
  for (let n = facts.from; n <= last; n++) out.push(n);
  return out;
}

/**
 * A question's window from the episode it opens at (A7): { eps, ended }, its episodes in order and whether its last is known
 * (its own end, the game's, or the next phase's start once the viewer has seen it). Asked once, the game's episodes. Past the
 * game's end, or past the season's last results once it's over, it stops there.
 */
function windowOf(q, start, facts) {
  if (q.asked === 'once') return { eps: spanEpisodes(facts), ended: !!facts.over };
  let end = null;
  if (q.asked === 'every') end = start + q.every - 1;
  else if (q.asked === 'phase') {
    // To where the next phase's window opens, once the viewer has seen that phase begin.
    const next = (facts.windows || []).find((x) => x.at > start);
    end = next && Number.isInteger(facts.seen) && facts.seen >= next.from ? next.at - 1 : null;
  } else end = start + (Number.isInteger(q.over) && q.over > 1 ? q.over : 1) - 1;
  if (facts.to !== null && (end === null || end > facts.to)) end = facts.to;
  const seen = [...facts.episodes.keys()];
  const last = seen.length ? Math.max(...seen) : start - 1;
  // Over: what the game had is all it has.
  if (facts.over && (end === null || end > last)) end = Math.max(start, last);
  const eps = [];
  for (let n = start; n <= (end === null ? last : end); n++) eps.push(n);
  return { eps, ended: end !== null };
}

/**
 * A pairs question's pairs (A8): drawn from who was in at the game's start, the same every time (a shuffle seeded by the
 * question and who's in, never stored, and never by how anybody's done): [[a, b], ...].
 *
 * `pairs: "all"` (the user, 2026-12-26: a question never picks a person out): everybody who's in is in one, and only one. An odd one out
 * makes one of them three to choose from. Past MAX_PAIRS pairs' worth of people there are still only that many to call, more of them of
 * three. A number is a game from before: that many pairs, the ones it has always had, to its end.
 */
function pairsFrom(q, ids) {
  const list = [...new Set(ids)].sort();
  let h = 2166136261;
  for (const ch of `${q.id}|${list.join(',')}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const all = q.pairs === 'all';
  const most = all ? MAX_PAIRS : q.pairs || 0;
  const out = [];
  for (let i = 0; i + 1 < list.length && out.length < most; i += 2) out.push([list[i], list[i + 1]]);
  if (all && out.length) list.slice(out.length * 2).forEach((id, i) => out[i % out.length].push(id));
  return out;
}
/** A pair's key, for its answers ({ "a|b": who }): its ids (two, or three), sorted. Keyed by who's in it, so a pair drawn again after a
 *  cast correction is never graded against someone's answer for another. */
const pairKey = (pair) => [...pair].sort().join('|');

/**
 * Where each person stands in a ranking (A8), as the places they could hold (0-based, ties sharing a block), `groups` in order
 * (each a list of ids that tie): the order and each one's places.
 */
function placesOf(groups) {
  const order = [];
  const places = {};
  for (const g of groups) {
    const lo = order.length;
    for (const id of g) places[id] = [lo, lo + g.length - 1];
    order.push(...g);
  }
  return { order, places };
}
/** A leaderboard (A8): everyone given, by their counts (a moment's, or their points), the most first, ties together. */
function placesBy(counts, ids) {
  const by = new Map();
  for (const id of ids) {
    const c = counts.get(id) || 0;
    if (!by.has(c)) by.set(c, []);
    by.get(c).push(id);
  }
  return placesOf([...by.keys()].sort((a, b) => b - a).map((c) => by.get(c)));
}

/** The groups (distinct, none for nobody's) a list of people were on in an episode. */
function groupsIn(ids, e) {
  const out = [];
  for (const id of ids) {
    const g = e && e.groups ? e.groups.get(id) : null;
    if (g && !out.includes(g)) out.push(g);
  }
  return out;
}
/** How many times a moment happened to each person in an episode (empty before its full results). */
const tally = (e, moment) => (e && e.who && e.who.get(moment)) || new Map();
/** Who was still in at an episode's start (none when the facts don't say). */
const inAt = (e) => (e && Array.isArray(e.in) ? e.in : []);
/** The people a tally says it happened to most (ties all), and how many times; nobody when it didn't happen. */
function most(counts) {
  let best = 0;
  for (const c of counts.values()) if (c > best) best = c;
  return { best, who: best > 0 ? [...counts].filter(([, c]) => c === best).map(([id]) => id) : [] };
}
/** Who held a role in an episode, among a list of people. */
const holding = (e, ids, role) => ids.filter((id) => e.roles && e.roles.get(id) === role);
/** A ranking's verdict (A8): everyone in order, and the places each could hold (0-based; ties share a block). */
function ranked(order, places) {
  const v = known(order);
  v.places = places;
  return v;
}
/** A group answer's verdict: settled only by the groups the right people were on (nobody on one: off, never a question
 *  nobody can get right). Any other answer's, as it is. */
function forGroups(q, v) {
  if (q.answer !== 'group' || v.state !== 'known' || (v.groups && v.groups.length)) return v;
  return off("Nobody it happened to was on a group");
}

/**
 * What the results say over a window (`w`, windowOf): asked once, the game; over N, every N, by phase (A7). Who went home: asked
 * once, the first to go in the game; over a window, anyone who went home in it.
 */
function overWindow(q, w, facts) {
  const st = q.settle;
  const eps = w.eps;
  const at = (n) => facts.episodes.get(n);
  if (st.by === 'results' && st.take === 'order') {
    // The order they went home in the window (A8: the boot order), once every one of its episodes is in.
    if (!w.ended || !eps.every((n) => { const e = at(n); return !!e && e.out !== null; })) return WAITING;
    // Who went home the same night share their places: nothing in the results says which went first. Somebody who came back and went
    // again has the place they went in first (docs/PLAN-returns.md).
    const been = new Set();
    const nights = eps.map((n) => at(n).out.filter((id) => !been.has(id) && been.add(id))).filter((g) => g.length);
    if (!nights.length) return off('Nobody went home');
    const { order, places } = placesOf(nights);
    return ranked(order, places);
  }
  if (st.by === 'results') {
    if (q.asked === 'once') {
      // The first to go home in the game: the first episode someone did, once every one before it is in.
      for (const n of eps) {
        const e = at(n);
        if (!e || e.out === null) return WAITING;
        const left = goneIn(st, e);
        if (left.length) return known(left, undefined, groupsIn(left, e));
      }
      return facts.over ? off(nobodyWent(st)) : WAITING;
    }
    if (!w.ended || !eps.every((n) => { const e = at(n); return !!e && e.out !== null; })) return WAITING;
    const gone = [];
    const groups = [];
    for (const n of eps) {
      const left = goneIn(st, at(n));
      gone.push(...left.filter((id) => !gone.includes(id)));
      for (const g of groupsIn(left, at(n))) if (!groups.includes(g)) groups.push(g);
    }
    return gone.length ? known(gone, undefined, groups) : off(nobodyWent(st));
  }
  // Every one of the window's episodes with its full results, once its end is known: what's only known at the end.
  const whole = w.ended && eps.every((n) => { const e = at(n); return !!e && e.events !== null; });
  if (st.by === 'phase') {
    // Whether a phase started in the window: yes once its start is known there; no once it's known elsewhere, or the game is
    // over without it (a start the desk confirms late is never read as "no").
    const s = facts.phases ? facts.phases.get(st.phase) : undefined;
    if (Number.isInteger(s)) return known([eps.includes(s) ? 'yes' : 'no']);
    return facts.over && whole ? known(['no']) : WAITING;
  }
  if (st.by === 'role') {
    if (!whole || !eps.length) return WAITING;
    if (st.take === 'who') {
      // Anyone who held it in the window.
      const who = [];
      for (const n of eps) { const e = at(n); for (const id of holding(e, inAt(e), st.role)) if (!who.includes(id)) who.push(id); }
      return who.length ? known(who) : off(`Nobody was a ${st.role}`);
    }
    // Who held it among those in at the window's last episode.
    const last = at(eps[eps.length - 1]);
    const end = holding(last, inAt(last), st.role);
    return st.take === 'count' ? known([], end.length) : end.length ? known(end) : off(`No ${st.role} made it to the end`);
  }
  if (st.by === 'points' || st.take === 'order') {
    // A leaderboard (A8): everyone in at the window's start by a moment's count, or by their points by the game's rules, over
    // the window, once all of it is in. Who scored most: the top (ties all); nobody, when nobody scored.
    if (!whole || !eps.length) return WAITING;
    const counts = new Map();
    for (const n of eps) {
      const m = st.by === 'points' ? at(n).points || new Map() : tally(at(n), st.moment);
      for (const [id, k] of m) counts.set(id, (counts.get(id) || 0) + k);
    }
    const people = inAt(at(eps[0])).length ? inAt(at(eps[0])) : [...counts.keys()];
    if (st.take === 'most') {
      const best = Math.max(...people.map((id) => counts.get(id) || 0));
      const top = people.filter((id) => (counts.get(id) || 0) === best);
      return best > 0 || top.length < people.length ? known(top, best) : off('Nobody scored');
    }
    const { order, places } = placesBy(counts, people);
    return ranked(order, places);
  }
  if (st.take === 'first') {
    // The first episode it happened in (its number), and who it happened to there, once every episode before it is in.
    for (const n of eps) {
      const e = at(n);
      if (!e || e.events === null) return WAITING;
      const who = [...tally(e, st.moment)].filter(([, k]) => k > 0).map(([id]) => id);
      if (who.length || (e.events.get(st.moment) || 0) > 0) return known(who, n, groupsIn(who, e));
    }
    return whole ? off(NOBODY) : WAITING;
  }
  // A moment over the window: it happened as soon as it does; it didn't, its count, who it happened to and who most, once
  // every one of its episodes has its full results.
  let count = 0;
  const counts = new Map();
  const groups = [];
  // About one person (B0): void when they'd gone home before the window started.
  if (st.who !== undefined && eps.length) {
    const first = at(eps[0]);
    if (first && first.out !== null && !inAt(first).includes(st.who)) return off('They had gone home');
  }
  for (const n of eps) {
    const e = facts.episodes.get(n);
    if (!e || e.events === null) continue;
    const c = st.who !== undefined ? tally(e, st.moment).get(st.who) || 0 : e.events.get(st.moment) || 0;
    if (st.take === 'happened' && c > 0) return known(['yes']);
    count += c;
    for (const [id, k] of tally(e, st.moment)) {
      if (!(k > 0)) continue;
      counts.set(id, (counts.get(id) || 0) + k);
      for (const g of groupsIn([id], e)) if (!groups.includes(g)) groups.push(g);
    }
  }
  if (!whole) return WAITING;
  if (st.take === 'happened') return known(['no']);
  if (st.take === 'count') return known([], count);
  if (st.take === 'who') return counts.size ? known([...counts.keys()], undefined, groups) : off(NOBODY);
  const m = most(counts);
  return m.who.length ? known(m.who, m.best) : off(NOBODY);
}

/**
 * A13: the round of trivia before an episode, by its key (facts.trivia: the batch written after the episode before). Graded once
 * its episode has results as far as the viewer has seen (it locked as that episode started, so nothing changes after), each of the
 * key's questions its own verdict, by id, as a question about each person's are. Its fallback is void: a round with no key (the
 * premiere's, a run that wrote nothing, every question pulled) is off, no points either way. No key read at all (a reader that
 * isn't the server's): waiting.
 */
function triviaVerdict(episode, facts) {
  if (!facts.episodes.has(episode)) return WAITING;
  if (!(facts.trivia instanceof Map)) return WAITING;
  const key = facts.trivia.get(episode) || [];
  if (!key.length) return off("There was no trivia for it: it doesn't count either way");
  const each = {};
  for (const t of key) each[t.id] = known([t.answer]);
  return { state: 'known', right: [], each };
}

/**
 * docs/PLAN-story-games.md, "What happens next?": an episode's questions, each by its own answer (facts.see), by id as a trivia round's
 * are. It waits for no results, only for an answer: one still open isn't in it, so it counts for nobody yet, and one put right works
 * the points out again. None settled: waiting, till the game's over (then it doesn't count either way), or the episode's gone by with
 * nothing asked.
 */
function seeVerdict(episode, facts) {
  if (!(facts.see instanceof Map)) return WAITING;
  const key = facts.see.get(episode) || [];
  if (!key.length) return facts.episodes.has(episode) ? off("There was nothing asked about it: it doesn't count either way") : WAITING;
  const each = {};
  // (Each by its own choices, more than one of them right where two did it; and worth what it was dealt at: story-shapes.ts pointsFor. An award's choices are each worth their own: awards/ballot.js.)
  // (One somebody left is filled in for them, and in a game played with films it's whichever of theirs is up for it: `award`, the question itself, for awards/ballot.js withLeft.)
  for (const t of key) if (Array.isArray(t.right)) each[t.id] = { ...known(t.right), worth: isNum(t.points) ? t.points : 1, ...(isObj(t.worth) ? { worths: t.worth } : {}), ...(t.films ? { award: { id: t.id, films: t.films, right: t.right, given: t.given } } : t.left ? { award: { id: t.id, options: t.options, left: t.left, fill: t.fill, draw: t.draw } } : {}) };
  if (Object.keys(each).length) return { state: 'known', right: [], each };
  return facts.over ? off("Nobody settled them: they don't count either way") : WAITING;
}
/** A few questions at once, each graded by its own key: a trivia round, an episode's questions. */
const isRound = (q) => isTrivia(q) || isSee(q);

/**
 * A13 part 2: an episode fact (facts.episodeFacts: what research said of it, the server's), graded once its episode has results as
 * far as the viewer has seen, as any question about the episode is. Its fallback from the start is void, no points either way:
 * research's answer for the episode came without it or wasn't sure, the title isn't a line from the episode, someone outside the cast
 * said it (the host) or someone already out of the game (a juror): nobody could pick them. Research's answer not stored yet (the full
 * run comes after the early results, the game's last episode's too): waiting, until research for a later episode the viewer has seen
 * is stored (its run for this one came to nothing): void. No facts read at all: waiting.
 */
function factVerdict(q, episode, facts) {
  if (!facts.episodes.has(episode)) return WAITING;
  if (!(facts.episodeFacts instanceof Map)) return WAITING;
  const st = q.settle;
  const said = facts.episodeFacts.get(episode);
  if (!said) {
    const seen = Number.isInteger(facts.seen) ? facts.seen : Math.max(0, ...facts.episodes.keys());
    return [...facts.episodeFacts.keys()].some((n) => n > episode && n <= seen) ? off("Research didn't say: it doesn't count either way") : WAITING;
  }
  const o = said[st.fact];
  if (!o) return off("Research didn't say: it doesn't count either way");
  // A13 part 2b: not sure yet while research may still settle it (the morning's runs, before the episode's final results).
  if (o.state === 'pending') return WAITING;
  if (o.state === 'unsure') return off(`${o.why}: it doesn't count either way`);
  if (o.state === 'none') return off("The title isn't a line from the episode: it doesn't count either way");
  if (o.state === 'outside') return off(`${o.name} said it, who wasn't one to pick: it doesn't count either way`);
  if (o.state !== 'who') return off("Research didn't say: it doesn't count either way");
  const e = facts.episodes.get(episode);
  // Someone not in at the episode's start (a juror at the finale) couldn't be picked either.
  if (inAt(e).length && !inAt(e).includes(o.who)) return off(`${facts.names.get(o.who) || o.name} said it, who wasn't one to pick: it doesn't count either way`);
  return known([o.who], undefined, groupsIn([o.who], e));
}

/**
 * A14 part 7: a number from a vetted outside source (facts.outside: the stored number, the server's), graded once its episode has
 * results as far as the viewer has seen (the spoiler guard's, as any question about the episode) and its number is stored: read once,
 * `after` days after the episode aired, so every league on the season reads the same one. Its fallback from the start is void, no
 * points either way: the source had none by then (TVmaze's rating needs enough votes), or the season wasn't linked to it any more.
 * Not read yet (its moment is still to come, or the read is still being tried): waiting. No numbers read at all: waiting.
 */
function outsideVerdict(q, episode, facts) {
  if (!facts.episodes.has(episode)) return WAITING;
  if (!(facts.outside instanceof Map)) return WAITING;
  const said = facts.outside.get(episode);
  const o = said ? said[outsideKey(q.settle)] : undefined;
  if (!o || o.state === 'pending') return WAITING;
  if (o.state === 'value' && Number.isFinite(o.value)) return known([], o.value);
  return off(`${o.why || 'There was no rating for it'}: it doesn't count either way`);
}

/** Several people whose stats add up (Pick a few; the user, 2026-12-25): nobody's right or wrong, what each did at the question's own table
 *  ({ by: 'stat', take: 'sum', points }) is what naming them earns. */
const isSum = (st) => isObj(st) && st.by === 'stat' && st.take === 'sum';
/** What everyone in a game is worth to such a question, by the league's id (and the provider's, for an answer given before the league had
 *  them): { worth, right: those worth anything }. Nobody's numbers in at all: off, as the most's is. */
function worthIn(st, g) {
  const lines = isObj(g.lines) ? g.lines : {};
  const ids = Object.keys(lines);
  if (!ids.length) return { off: NOBODY };
  const worth = {};
  for (const id of ids) {
    const n = statLine({ points: st.points, byPosition: st.byPosition }, lines[id], { group: isObj(g.positions) ? g.positions[id] : null }).points;
    if (!n) continue;
    worth[id] = n;
    if (isObj(g.aliases) && g.aliases[id]) worth[g.aliases[id]] = n;
  }
  return { right: ids.filter((id) => worth[id] > 0), worth };
}
/** What one answer to such a question adds up to, its picks once each. */
const sumOf = (q, v, answer) => Seq.round([...new Set(picks(q, answer))].reduce((n, id) => n + ((v.worth && v.worth[id]) || 0), 0));

/**
 * L1 part 4b: where a sports question stands in a game (facts.games' one): { right?, value? }, or { off: why } (a tie, a bout with
 * no winner, nobody with the stat). A final: who wins (a team game's side, a field's first, a card's bout's winner), both sides'
 * points, the margin. A stat: of a player, theirs; of a team, among its players (its players' added, for a value); of a list of
 * players, who has the most among them alone; else the game's.
 *
 * Lane 6 part 63 (decided 2026-12-22, as a sportsbook has it): a question about a player it names is off for everyone, no points
 * either way, when they never got into the game (`g.played`, who did, where the provider says: never read off a missing line, since
 * a receiver nobody threw to is missing too and "or fewer" is right for them). Between the players it names, one is enough. Played at
 * all, then left: it stands on what they did. The most of a side or of the game, anyone in it: it stands, and whoever named someone
 * who sat gets nothing. `sat` says who.
 */
function standingIn(st, g, q) {
  const lines = isObj(g.lines) ? g.lines : {};
  if (isSum(st)) return worthIn(st, g);
  // Step 5 (live calls): what the call's part of the game said happened (sports/window.ts windowCall), known once it's decided.
  if (st.by === 'final' && st.take === 'call') {
    if (g.call === undefined) return { off: 'Not decided yet' };
    if (g.call === null) return { off: "It didn't play out (the half or the game ended first): it doesn't count either way" };
    // Who scores next, asked without Nobody as an answer: no more scoring counts for nobody.
    if (g.call === DRAW && !(q && q.draw === true)) return { off: "Nobody scored again: it doesn't count either way" };
    return { right: [g.call] };
  }
  // C4: a team's wins over the span (spanWins).
  if (st.by === 'final' && st.take === 'wins') return isNum(g.wins) ? { value: g.wins } : { off: "The games' results aren't known" };
  if (st.by === 'final') {
    if (isObj(g.bouts)) {
      const bouts = Object.entries(g.bouts);
      const found = st.of === undefined || st.of === 'main' ? bouts.find(([, b]) => b.main) : bouts.find(([id]) => id === st.of);
      if (!found) return { off: "That bout isn't on the card: it doesn't count either way" };
      if (st.take !== 'winner') return { off: 'A bout has no total' };
      const b = found[1];
      if (b.winner) return { right: [b.winner] };
      return { off: b.outcome === 'draw' ? "A draw: it doesn't count either way" : b.outcome === 'nc' ? "No contest: it doesn't count either way" : 'Not decided yet' };
    }
    if (isObj(g.places)) {
      // G3 part 3: a field's top `place` (a podium's 3), the tied at its last place all in (golf's T3); nobody placed yet, not known.
      if (st.take === 'top') {
        const top = Object.keys(g.places).filter((id) => isNum(g.places[id]) && g.places[id] <= st.place);
        return top.length ? { right: top } : { off: 'Nobody has finished yet' };
      }
      if (st.take !== 'winner') return { off: 'A field has no total' };
      const first = Object.keys(g.places).filter((id) => g.places[id] === 1);
      return first.length ? { right: first } : { off: 'Nobody has won yet' };
    }
    const sides = Array.isArray(g.sides) ? g.sides : [];
    if (st.take === 'top') return { off: sides.length === 2 ? "A team game has two sides: it doesn't count either way" : "The field's places aren't known" };
    if (sides.length !== 2) return { off: "The game's sides aren't known" };
    const [a, b] = sides;
    if (st.take === 'total') return { value: a.score + b.score };
    if (st.take === 'margin') return { value: Math.abs(a.score - b.score) };
    // L4 part 1a: who wins is who the final says won, extra time and penalties included (a sportsbook's three ways settle at 90
    // minutes: not ours): level after a shootout, its winner. A question that takes a draw has it right on a tie; else it's off.
    if (a.score === b.score && isNum(a.shootout) && isNum(b.shootout) && a.shootout !== b.shootout) return { right: [a.shootout > b.shootout ? a.id : b.id] };
    if (a.score === b.score) return q && q.draw === true ? { right: [DRAW] } : { off: "A tie: it doesn't count either way" };
    return { right: [a.score > b.score ? a.id : b.id] };
  }
  const teams = isObj(g.teams) ? g.teams : {};
  const sideIds = new Set((Array.isArray(g.sides) ? g.sides : []).map((x) => x.id));
  const ofTeam = st.of !== undefined && (sideIds.has(st.of) || Object.values(teams).includes(st.of));
  // A person by the league's id, or by their provider's (a question made before the league had them: Make a game's over/under).
  const aliases = isObj(g.aliases) ? g.aliases : {};
  let whose = Object.keys(lines).filter((id) => st.of === undefined || (ofTeam ? teams[id] === st.of : id === st.of || aliases[id] === st.of));
  const of = (id) => (isNum(lines[id] && lines[id][st.stat]) ? lines[id][st.stat] : 0);
  if (Array.isArray(g.played) && st.of !== undefined && !ofTeam) {
    const got = new Set(g.played);
    const sat = (Array.isArray(st.of) ? st.of : [st.of]).filter((x) => !got.has(x) && !g.played.some((id) => aliases[id] === x));
    if (sat.length) return { off: SAT, sat };
  }
  // Between the players it names ("Who has more rushing yards?", the matchup's two), whoever leads the game: a count missing is none of
  // it, level they're each right (as the most's ties are), and none of them with any, or only someone who never played ahead, is off.
  if (Array.isArray(st.of)) {
    const named = st.of.map((x) => Object.keys(lines).find((id) => id === x || aliases[id] === x) || x);
    const top = Math.max(...named.map(of));
    const right = named.filter((id) => lines[id] && of(id) === top);
    return right.length && named.some((id) => of(id) !== 0) ? { right, value: top } : { off: NOBODY };
  }
  if (st.take === 'value') return { value: whose.reduce((n, id) => n + of(id), 0) };
  // A place's missing is out of the places (golf's cut): never its least. A count's missing is none of it.
  if (Array.isArray(g.placed) && g.placed.includes(st.stat)) whose = whose.filter((id) => isNum(lines[id] && lines[id][st.stat]));
  if (!whose.length) return { off: NOBODY };
  let best = st.take === 'most' ? Math.max(...whose.map(of)) : Math.min(...whose.map(of));
  if (st.take === 'most' && best <= 0) {
    // A stat that can be under 0 (plus-minus): the most of those who have it; nobody with any of it, nobody.
    const had = whose.filter((id) => isNum(lines[id] && lines[id][st.stat]));
    if (!had.length || had.every((id) => lines[id][st.stat] === 0)) return { off: NOBODY };
    whose = had;
    best = Math.max(...had.map(of));
  }
  return { right: whose.filter((id) => of(id) === best), value: best };
}

/**
 * L1 part 4b: a question asked once, the game's span's: its one game, or a stat over its games added up (each one's lines; a
 * series' home runs), final once every game of the span is (one called off counts nothing), the span's end known; else where it
 * stands so far.
 */
function spanGame(q, facts) {
  if (facts.from === null) return null;
  if (q.settle.by === 'final' && q.settle.take === 'wins') return spanWins(q.settle.of, facts);
  if (q.settle.by !== 'stat' || facts.to === facts.from) return facts.games.get(facts.from) || null;
  const last = facts.to !== null ? facts.to : Math.max(facts.from, ...facts.games.keys());
  const games = [];
  for (let n = facts.from; n <= last; n++) if (facts.games.has(n)) games.push(facts.games.get(n));
  if (!games.length) return null;
  const lines = {};
  const teams = {};
  const aliases = {};
  // Who got into any of them, once every one says who did.
  const said = games.filter((g) => g.status !== 'off');
  const played = said.length && said.every((g) => Array.isArray(g.played)) ? { played: [...new Set(said.flatMap((g) => g.played))] } : {};
  for (const g of games) {
    if (g.status === 'off') continue;
    // Places don't add up (the check refuses one asked so): only the counts.
    const placed = new Set(Array.isArray(g.placed) ? g.placed : []);
    for (const [id, l] of Object.entries(g.lines || {})) {
      const into = (lines[id] = lines[id] || {});
      for (const [k, v] of Object.entries(l)) if (isNum(v) && !placed.has(k)) into[k] = (into[k] || 0) + v;
    }
    Object.assign(teams, g.teams || {});
    Object.assign(aliases, g.aliases || {});
  }
  const counted = facts.to !== null ? last - facts.from + 1 : null;
  const over = (counted === null ? facts.over : games.length === counted) && games.every((g) => g.status === 'final' || g.status === 'off');
  const status = over ? 'final' : games.some((g) => g.status !== 'pre') ? 'in' : 'pre';
  return { status, sides: [], lines, teams, placed: games[0].placed, ...played, ...(Object.keys(aliases).length ? { aliases } : {}) };
}

/**
 * C4 (docs/PLAN-sports-couch.md, the season call): a team's wins over the span's games, as one game's facts ({ status, wins }): each
 * final game it won (who wins as standingIn reads it: a shootout's winner on a level score), a tie or a loss none, a game called off
 * nothing; final once every game of the span is (or called off), the span's end known; else where it stands so far.
 */
function spanWins(team, facts) {
  const last = facts.to !== null ? facts.to : Math.max(facts.from, ...facts.games.keys());
  const games = [];
  for (let n = facts.from; n <= last; n++) if (facts.games.has(n)) games.push(facts.games.get(n));
  if (!games.length) return null;
  let wins = 0;
  for (const g of games) {
    if (g.status !== 'final') continue;
    const won = standingIn({ by: 'final', take: 'winner' }, g, null).right;
    if (Array.isArray(won) && won.includes(team)) wins++;
  }
  const counted = facts.to !== null ? last - facts.from + 1 : null;
  const over = (counted === null ? facts.over : games.length === counted) && games.every((g) => g.status === 'final' || g.status === 'off');
  return { status: over ? 'final' : games.some((g) => g.status !== 'pre') ? 'in' : 'pre', sides: [], wins };
}

/**
 * L1 part 4b: a question a sport's game settles (facts.games), graded once the game is final as of the viewer's moment (a later
 * watch's: the game as far as they've seen it), its answers locked at the game's start as any episode's. An over on the total is
 * known the moment the total passes its line (scores only add: `early`); anything else live is still waiting, with where it
 * stands (`live`: the value or who's ahead, for the phone). A game called off, a tie, a bout with no winner: off. L8 part 1's
 * engine items, part 2: a bracket of the playoffs, on a league's playoffs' series as one card (facts.playoffs: the server's, as of
 * the viewer's moment), known once the final's series is won.
 */
function sportsVerdict(q, episode, facts) {
  if (q.settle.take === 'bracket' && q.settle.of === Bracket.PLAYOFFS) return gameVerdict(q, facts.playoffs || null);
  if (!(facts.games instanceof Map)) return WAITING;
  return gameVerdict(q, q.asked === 'once' ? spanGame(q, facts) : facts.games.get(episode), lineOf(q, facts, episode, ''));
}

/**
 * L3 part 3b: the key of the line an over/under on a game's own line plays by (AnswerFacts.lines): the question, its window (the
 * grader's episode: 0 asked once) and the game (an episode's one game '', a question about each game each one's event id).
 */
const lineKey = (q, window, event) => `${q.id}|${window}|${event}`;
/** The line a question plays by on a game: its own (a number), or on the game's own (`line: 'game'`) the one kept when it opened in
 *  the league (none kept: null). */
function lineOf(q, facts, window, event) {
  if (q.line !== LINE_GAME) return isNum(q.line) ? q.line : null;
  const v = facts && facts.lines instanceof Map ? facts.lines.get(lineKey(q, window, event)) : undefined;
  return isNum(v) ? v : null;
}
/** L3 part 3b: why a game's questions don't count when it wasn't played (sports/score.ts: the provider's status). */
const calledOffWhy = (g) =>
  g.called === 'postponed' ? "The game was postponed: it doesn't count either way" : g.called === 'canceled' ? "The game was cancelled: it doesn't count either way" : "The game wasn't played: it doesn't count either way";

/** How a question a sport's game settles stands on one game (`g`: its facts as of the viewer's moment, or none yet; `line`: the
 *  line it plays by, an over/under's: lineOf). */
function gameVerdict(q, g, line = isNum(q.line) ? q.line : null) {
  if (!g || g.status === 'pre') return WAITING;
  if (g.status === 'off') return off(calledOffWhy(g));
  // L3 part 3b: an over/under on the game's own line that never had one by the time it started: nobody could answer it.
  if (q.line === LINE_GAME && q.answer === 'overUnder' && line === null) return off("No line came out before the game: it doesn't count either way");
  const ln = q.line === LINE_GAME && line !== null ? { line } : {};
  const st = q.settle;
  // L4 part 2: a bracket, its draw's winners round by round (sequence/bracket.js), known once the card is final; live, the draw so far.
  if (st.by === 'final' && st.take === 'bracket') {
    const field = Bracket.bracketOf(g.bouts, st.of);
    if (field.first === null) return g.status === 'final' ? off("That draw isn't on the card: it doesn't count either way") : WAITING;
    return g.status === 'final' ? { ...known([]), bracket: field } : { state: 'waiting', live: { bracket: field } };
  }
  const now = standingIn(st, g, q);
  if (g.status === 'final') return now.off ? off(now.off, now.sat) : { ...known(now.right || [], now.value), ...ln, ...(now.worth ? { worth: now.worth } : {}) };
  if (st.by === 'final' && st.take === 'total' && q.answer === 'overUnder' && line !== null && isNum(now.value) && now.value > line) return { ...known([], now.value), early: true, ...ln };
  return now.off ? WAITING : { state: 'waiting', live: now };
}

/**
 * L3 part 2f part 2: a question asked of each game of the episode (each: 'game'), one verdict for each of its games as linked
 * (facts.slate: event id to the game's facts, as of the viewer's mark), each as one game's question is graded (gameVerdict).
 * Known once every game of the episode is over (final, or off: that game's picks void); before, waiting, with how each stands
 * (`live.each`: the games settled so far, and where the rest are). An episode with no game linked waits.
 */
function eachGameVerdict(q, episode, facts) {
  const games = facts.slate instanceof Map ? facts.slate.get(episode) : undefined;
  if (!(games instanceof Map) || !games.size) return WAITING;
  const base = baseOf(q);
  const each = {};
  let over = true;
  for (const [id, g] of games) {
    const v = gameVerdict(base, g, lineOf(q, facts, episode, id));
    each[id] = v;
    if (v.state === 'waiting') over = false;
  }
  return over ? { state: 'known', right: [], each } : { state: 'waiting', live: { each } };
}

/**
 * A14 part 1: a question the players' own answers settle (settle.by 'players'), from `answers`, the window's answers that settle it
 * (its own, or with `of` the game's question it names: the grader's, [{ playerId, answer }]): the answer most of them gave is right
 * (majority), or the one fewest did (minority). Data settles it, the couch's answers, never what happened on the show. Known once its
 * window's first episode (the game's, asked once) has results as far as the viewer has seen: every answer is in by its lock, which is
 * that episode's start, and its points come with the episode, as every question's do. Its fallbacks, from the start: fewer than two
 * answers, or a minority everyone answered the same way, is off (void: no points either way); a tie for the most (or the fewest) is
 * off with `tie` 'none' (the default), or each tied answer right with 'all'. `tally`: each answer given and how many gave it, most
 * first.
 */
function playersVerdict(q, episode, facts, answers) {
  const at = q.asked === 'once' ? facts.from : episode;
  if (!Number.isInteger(at) || !facts.episodes.has(at)) return WAITING;
  const st = q.settle;
  const counts = new Map();
  for (const a of answers || []) {
    // A wagered answer counts by what it says, not its stake.
    const raw = isObj(a.answer) && 'answer' in a.answer ? a.answer.answer : a.answer;
    const x = picks(q, raw)[0];
    if (x === undefined || x === null || x === '') continue;
    const k = key(q, x);
    if (!counts.has(k)) counts.set(k, { answer: x, n: 0 });
    counts.get(k).n++;
  }
  const tally = [...counts.values()].sort((a, b) => b.n - a.n);
  const given = tally.reduce((n, t) => n + t.n, 0);
  const said = (v) => ({ ...v, tally });
  if (given < 2) return said(off("Fewer than two of you answered: it doesn't count either way"));
  if (st.take === 'minority' && tally.length < 2) return said(off("You all said the same, so nobody's in the minority: it doesn't count either way"));
  const best = st.take === 'minority' ? tally[tally.length - 1].n : tally[0].n;
  const top = tally.filter((t) => t.n === best);
  if (top.length > 1 && st.tie !== 'all') return said(off("It was a tie: it doesn't count either way"));
  return said(known(top.map((t) => t.answer)));
}

/** How a question stands for the window it opens at `episode` (asked each, every N or by phase) or the game (asked once;
 *  `episode` ignored). A14 part 1: `answers`, what settles a question the players settle (playersVerdict). */
function verdictOf(q, episode, facts, answers) {
  const v = plainVerdict(q, episode, facts, answers);
  if (q.odds === 'likely' && v.state === 'known') return { ...v, could: couldBe(q, episode, facts) };
  return isBeat(q) ? beatVerdict(q, episode, facts, v) : v;
}
/** What a bet paying by how likely it is goes by, in the window it opens at: { of (how many it could be: the people still in, or the teams), last (the night the season ends), best (going by the record: the likeliest person's chance, AnswerLogic.likeliest) }. */
function couldBe(q, episode, facts) {
  const at = q.asked === 'once' ? facts.from : episode;
  const e = facts.episodes.get(at);
  const best = q.record && typeof facts.likeliest === 'function' ? facts.likeliest(q, at) : 0;
  return { of: e ? (q.answer === 'group' ? e.teams : e.of) || 0 : 0, last: Number.isInteger(facts.endedAt) && facts.endedAt === at, ...(best ? { best } : {}) };
}
/**
 * What a right bet returns, times what's on it: a fixed one its number, even money 2, and one paying by how likely it is worked out from `could` (couldBe's, or for an episode still to
 * come AnswerLogic.couldBe's) and the answer. null for the pool's.
 */
function timesOf(q, could, answer) {
  if (q.odds === 'pool') return null;
  if (isNum(q.odds)) return q.odds;
  if (q.odds !== 'likely') return 2;
  if (q.answer === 'yesNo') return Likely.yesNoTimes(q.usual, norm(answer) === 'yes');
  if (!NAMES.includes(q.answer)) return 2;
  const c = could || { of: 0, last: false };
  return Likely.nameTimes({ of: c.of, usual: q.usual, last: c.last && !!q.settle && q.settle.by === 'results' && q.settle.take === 'out', team: q.answer === 'group', best: q.record ? c.best : 0 });
}
/** What a ticket pays with these parts ([{ q, could, answer }]), times what's on it. Two names on one bet come true twice as often, so they pay half (bet-times.ts says the same before it's placed). */
const ticketTimes = (parts, most) => Likely.ticketTimes(parts.map((p) => (timesOf(p.q, p.could, p.answer) || 1) / (Array.isArray(p.answer) ? p.answer.length : 1)), most);

// ---------- A14 part 2: a question played against the bot's own call ----------
// The bot isn't anyone's seat: its call stands for an answer only here, under a key no player's id can be.
const BOT = Symbol('bot');
/** A window's key ('question|episode', 0 asked once), as the grade and the bot's calls (facts.bot) have it. */
const botKey = (q, episode) => `${q.id}|${q.asked === 'once' ? 0 : episode}`;
/** The bot's call on a question's window, or undefined (no call, or no map). */
function botCall(q, episode, facts) {
  const m = facts && facts.bot;
  if (!(m instanceof Map)) return undefined;
  const c = m.get(botKey(q, episode));
  return c === null ? undefined : c;
}
/**
 * How a question played against the bot stands: waiting until the server has said the bot's calls (facts.bot: no map, no grade, as
 * trivia without its key); then as its own settle says, but with `beat.none` 'void' a window the bot made no call for, or whose
 * call is void (a group that didn't play as offered), doesn't count either way. 'plays' (the default) leaves it as it is: every
 * right answer scores (windowPoints, with no call to beat).
 */
function beatVerdict(q, episode, facts, v) {
  if (!(facts && facts.bot instanceof Map)) return WAITING;
  if (v.state !== 'known' || q.beat.none !== 'void') return v;
  const call = botCall(q, episode, facts);
  return call === undefined || voided(q, v, call) ? off("The bot made no call: it doesn't count either way") : v;
}
/** Whether the bot's call on a window was right: null while it isn't settled, for no call or a void one; a number, whether it was
 *  among the closest of the window's answers with it. */
function botRight(q, v, call, answers, facts) {
  if (call === undefined || call === null || !v || v.state !== 'known' || voided(q, v, call)) return null;
  if (q.answer === 'number') return pointsFor({ ...q, points: 1 }, v, [...(answers || []), { playerId: BOT, answer: call }], facts).has(BOT);
  return !!isRight(q, v, { playerId: BOT, answer: call }, [], facts);
}
/**
 * What each answer to a window earns against the bot's call, a right pick each (windowPoints multiplies them): a person or group
 * answer, each right pick the bot didn't name; a number, the closest with the bot's among them, only when the bot's isn't; a yes or
 * no, a choice or an over/under, only when the bot's call was wrong.
 */
function beatUnits(q, v, answers, facts, call) {
  const out = new Map();
  if (!v || v.state !== 'known') return out;
  const one = { ...q, points: 1 };
  if (NAMES.includes(q.answer)) {
    const right = rightAnswers(q, v, facts);
    if (!right) return out;
    const theirs = new Set(picks(q, call).map((x) => key(q, x)));
    const left = new Set(right.map((r) => key(q, r)).filter((k) => !theirs.has(k)));
    for (const a of answers) {
      const n = [...new Set(picks(q, a.answer))].filter((x) => left.has(key(q, x))).length;
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  if (q.answer === 'number') {
    const all = pointsFor(one, v, [...answers, { playerId: BOT, answer: call }], facts);
    return all.has(BOT) ? out : all;
  }
  return botRight(q, v, call, answers, facts) ? out : pointsFor(one, v, answers, facts);
}
/** The bot's call windowPoints plays against: a question played against it with a call on the window that isn't void, else
 *  undefined (it plays as usual). */
const beatCall = (q, v, o) =>
  isBeat(q) && o && o.bot !== undefined && o.bot !== null && !(v && v.state === 'known' && voided(q, v, o.bot)) ? o.bot : undefined;

function plainVerdict(q, episode, facts, answers) {
  // C7: a line of the card is a question about its moment that episode (the card drawn in turn: cardMoment), graded as one. Part 2:
  // a card the bot chooses reads the episode's choice (facts.cardChoices: the league's stamp), and waits while it isn't out.
  if (isCardLine(q)) {
    const choice = facts && facts.cardChoices instanceof Map ? facts.cardChoices.get(episode) : undefined;
    if (cardWaiting(q, episode, choice)) return WAITING;
    const m = cardMoment(q, episode, choice);
    // A card the bot chooses that came out without its choice, its fallback the week void.
    if (!m && q.card.by === 'bot' && q.card.fallback === 'void' && choice && choice.fallback === true) return off("The AI didn't pick this episode's card in time: it doesn't count either way");
    // A14 part 6: a card a host writes, its fallback void: a line the host didn't write in time.
    if (!m && q.card.by === 'host' && q.card.fallback === 'void') return off("The host didn't choose this one in time: it doesn't count either way");
    if (!m) return off("There's no line on the card for it: it doesn't count either way");
    return plainVerdict({ ...q, card: undefined, settle: { ...q.settle, moment: m } }, episode, facts, answers);
  }
  const st = q && q.settle;
  // G1 part 4: a moment a season added, in a window with an episode research couldn't settle it in (facts.unsureMoments, the
  // server's): void, no points either way, unless what research did say settles it anyway (it happened; it first happened before).
  if (st && st.by === 'moment' && facts && facts.unsureMoments instanceof Map && facts.unsureMoments.size) return addedVerdict(q, episode, facts, answers);
  if (st && st.by === 'players') return playersVerdict(q, episode, facts, answers);
  if (st && st.by === 'trivia') return triviaVerdict(episode, facts);
  if (st && st.by === 'see') return seeVerdict(episode, facts);
  if (st && st.by === 'outside') return outsideVerdict(q, episode, facts);
  if (st && st.by === 'couch') return couchVerdict(q, episode, facts);
  if (st && st.by === 'fact') {
    const fg = timelineGroups(q, episode, facts);
    return fg ? onTimeline(q, factVerdict(q, episode, facts), fg, facts) : forGroups(q, factVerdict(q, episode, facts));
  }
  if (q && q.each === 'game') return eachGameVerdict(q, episode, facts);
  if (st && (st.by === 'final' || st.by === 'stat')) return sportsVerdict(q, episode, facts);
  if (!st || !['results', 'moment', 'role', 'phase', 'points'].includes(st.by)) return WAITING; // the calls
  if (q.each) return eachVerdict(q, episode, facts);
  if (st.by === 'results' && st.take === 'outlast') return pairsVerdict(q, facts);
  const fg = timelineGroups(q, episode, facts);
  return fg ? onTimeline(q, verdictFor(q, episode, facts), fg, facts) : forGroups(q, verdictFor(q, episode, facts));
}

/** Whether a question reads its groups from the format's state over time where the season has them (A6 on F3 part 2): a group
 *  answer asked each episode, about the one episode (a window over several, or the game, reads the league's own groups). The
 *  server's faces and the grader both ask this. */
const readsTimeline = (q) => !!q && q.answer === 'group' && !q.each && q.asked === 'each' && !(Number.isInteger(q.over) && q.over > 1);

/** A group answer's groups from F3's timeline at an episode (facts.formatGroups: a season played in pairs), or null. */
function timelineGroups(q, episode, facts) {
  if (!readsTimeline(q) || !facts || !facts.formatGroups) return null;
  return facts.formatGroups.get(episode) || null;
}

/**
 * A group answer on the timeline's groups (A6 on F3, part 2): the right groups are the ones the right people were in as they were
 * offered at the lock (the groups going into the episode), graded on the groups that played it. Its spec's fallback (`fallback`,
 * 'void' by default; the default is the user's to set) when what was offered, or how it was played, isn't sure: void, off for
 * everyone, no points either way. A group offered that didn't play the episode as offered (re-drawn at its start, played apart)
 * is void for whoever picked it (`held`: the ones that did). 'carry-on' follows the people: a group is graded by who was in it as
 * offered, whatever happened to it. Waiting while the episode has no report and none after it, until the game is over (then
 * void: its research never came).
 */
function onTimeline(q, v, fg, facts) {
  if (v.state !== 'known') return v;
  // F4: an episode the league's own groups would otherwise have answered, which the timeline knows weren't who played with whom.
  if (fg.off === 'apart') return off("It was played without pairs or teams: it doesn't count either way");
  if (fg.off === 'unknown') return off("Who played with whom wasn't known going into it: it doesn't count either way");
  const groups = groupsIn(v.right, { groups: fg.byCastaway });
  if (q.fallback === 'carry-on') return groups.length ? { ...v, groups } : off('Nobody it happened to was in a group');
  if (!fg.played) return facts && facts.over ? off("Who played with whom isn't known: it doesn't count either way") : WAITING;
  if (!fg.lockSure || !fg.played.sure) return off("Who played with whom isn't sure: it doesn't count either way");
  if (!groups.length) return off('Nobody it happened to was in a group');
  const held = [...fg.played.held];
  return { ...v, groups: groups.filter((g) => fg.played.held.has(g)), held };
}

/** Whether an answer is void (A6 on F3): a group answer whose every pick is a group that didn't play the episode as offered. A13:
 *  a trivia answer naming none of the key's questions (the batch was written again after it was answered, or every one it named
 *  was pulled). An episode's questions, one naming none that are settled yet. */
function voided(q, v, a, who) {
  if (isRound(q)) return !!v && isObj(v.each) && !triviaNamed(v, a, who).length;
  if (q.answer !== 'group' || !v || !Array.isArray(v.held)) return false;
  const mine = picks(q, a);
  return mine.length > 0 && mine.every((x) => !v.held.includes(x));
}

/**
 * Who outlasted whom (A8), for each of a pairs question's pairs: decided once only one of them is left (they outlasted the other; of
 * three, both others), all gone by who went last (at the season's end, by where they finished); off when more than one made it to the game's end. Known once any
 * pair is decided; each pair's own verdict, by its index. Somebody who's come back is still in it: a pair their going had decided is
 * open again, and goes by where the two of them end (docs/PLAN-returns.md).
 */
function pairsVerdict(q, facts) {
  if (!Array.isArray(facts.startIn)) return WAITING;
  const pairs = pairsFrom(q, facts.startIn);
  // The episode each one went home in, as far as every episode before it is in: the game's own exits.
  const left = new Map();
  for (const n of spanEpisodes(facts)) {
    const e = facts.episodes.get(n);
    if (!e || e.out === null) break;
    e.out.forEach((id) => left.set(id, n));
    (e.back || []).forEach((id) => left.delete(id));
  }
  // Who went later; the same night, a tie (off), unless the season's finish order says (a game that runs to its end: its
  // finale's places); in a game with an end of its own, both still in at it is off too.
  const toEnd = facts.to === null && !!facts.order;
  const verdict = (pair) => {
    const still = pair.filter((id) => !left.has(id));
    const latest = Math.max(...pair.map((id) => left.get(id) || 0));
    const last = still.length ? still : pair.filter((id) => left.get(id) === latest);
    if (last.length === 1) return known([last[0]]);
    if (toEnd) {
      const at = last.map((id) => facts.order.indexOf(id));
      if (at.every((i) => i >= 0)) return known([last[at.indexOf(Math.min(...at))]]);
    }
    if (!still.length) return off('They went home the same night');
    return facts.over ? off(still.length > 2 ? 'All three made it to the end' : 'Both made it to the end') : WAITING;
  };
  const each = {};
  for (const pair of pairs) each[pairKey(pair)] = verdict(pair);
  return Object.values(each).some((v) => v.state !== 'waiting') ? { state: 'known', right: [], each } : WAITING;
}
/**
 * G1 part 4: a question on a moment a season added (formats/added-moments.js), graded as any moment's, then voided where research
 * couldn't say: facts.unsureMoments, Map episode -> the added moments research left unsure in it (and every episode before the one
 * it was first asked about). In its window (one episode asked each; else windowOf's), an episode it was unsure in voids the verdict
 * unless the answer stands whatever that episode held: it happened (a yes is a yes), or it first happened in an episode before it.
 */
function addedVerdict(q, episode, facts, answers) {
  const id = q.settle.moment;
  const v = plainVerdict(q, episode, { ...facts, unsureMoments: undefined }, answers);
  const single = q.asked === 'each' && !(Number.isInteger(q.over) && q.over > 1) && !['first', 'order'].includes(q.settle.take) && q.settle.by !== 'points';
  const eps = single ? [episode] : windowOf(q, episode, facts).eps;
  const unsure = eps.filter((n) => { const m = facts.unsureMoments.get(n); return !!m && m.has(id); });
  // Waiting stays waiting; a known answer or an off one ("It didn't happen") is research's word, which it couldn't give.
  if (!unsure.length || v.state === 'waiting') return v;
  if (q.settle.take === 'happened' && Array.isArray(v.right) && v.right.includes('yes')) return v;
  if (q.settle.take === 'first' && Number.isInteger(v.value) && v.value < Math.min(...unsure)) return v;
  return off("Research couldn't say whether it happened: it doesn't count either way");
}

function verdictFor(q, episode, facts) {
  const st = q.settle;
  const how = `${st.by}:${st.take}`;
  if (how === 'results:winner') return facts.winner ? known([facts.winner]) : facts.ended ? off('Nobody won') : WAITING;
  if (how === 'results:top') return facts.order ? known(facts.order.slice(0, st.place)) : WAITING;
  if (how === 'results:placed') {
    if (!facts.order) return WAITING;
    const who = facts.order[st.place - 1];
    return who ? known([who]) : off(`Nobody finished ${ORDINAL(st.place)}`);
  }
  if (how === 'phase:starts') {
    // Which episode a phase starts in (A7): once the viewer has seen it start; none, once the game is over without it.
    const s = facts.phases ? facts.phases.get(st.phase) : undefined;
    return Number.isInteger(s) ? known([], s) : facts.over ? off("It didn't start while the game was on") : WAITING;
  }
  if (how === 'results:split') {
    // The jury's vote split (A8): the finalists' votes, most first ("5-2-1"), once the season is over.
    if (!facts.ended) return WAITING;
    // A finalist with none is left out, as people say it ("5-3", not "5-3-0"), and so is a zero in an answer.
    const votes = [...(facts.jury || new Map()).values()].filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => b - a);
    return votes.length ? known([votes.join('-')]) : off('No jury vote was recorded');
  }
  if (how === 'results:votes') return votesVerdict(st, facts.episodes.get(episode));
  const windowedSettle = st.by === 'phase' || st.by === 'points' || st.take === 'first' || st.take === 'order';
  if (q.asked !== 'each' || windowedSettle || (Number.isInteger(q.over) && q.over > 1)) return overWindow(q, windowOf(q, episode, facts), facts);
  const e = facts.episodes.get(episode);
  if (st.by === 'results') {
    if (!e || e.out === null) return WAITING;
    const left = goneIn(st, e);
    if (st.take === 'stays') return known(inAt(e).filter((id) => !left.includes(id)));
    return left.length ? known(left, undefined, groupsIn(left, e)) : off(nobodyWent(st));
  }
  if (!e || e.events === null) return WAITING;
  if (st.by === 'role') {
    const end = holding(e, inAt(e).filter((id) => !(e.out || []).includes(id)), st.role);
    if (st.take === 'count') return known([], end.length);
    if (st.take === 'end') return end.length ? known(end) : off(`No ${st.role} is still in`);
    const who = holding(e, inAt(e), st.role);
    return who.length ? known(who) : off(`Nobody was a ${st.role}`);
  }
  const whose = aboutWhom(st, e);
  if (whose && whose.state === 'off') return whose;
  const c = whose ? whose.ids.reduce((n, id) => n + (tally(e, st.moment).get(id) || 0), 0) : e.events.get(st.moment) || 0;
  if (st.take === 'happened') return known([c > 0 ? 'yes' : 'no']);
  if (st.take === 'count') return known([], c);
  const counts = new Map([...tally(e, st.moment)].filter(([, k]) => k > 0));
  if (st.take === 'who') return counts.size ? known([...counts.keys()], undefined, groupsIn([...counts.keys()], e)) : off(NOBODY);
  const m = most(counts);
  return m.who.length ? known(m.who, m.best) : off(NOBODY);
}

/**
 * A question about each person (q.each): one verdict for each of those still in when it closes (at its window's start, or,
 * asked once, the game's first), from their own moment or whether they went home or stayed. Waiting until every one of
 * them is known: once every episode of its window has its results (its full results, for a moment) and its end is known.
 */
function eachVerdict(q, episode, facts) {
  const st = q.settle;
  const how = `${st.by}:${st.take}`;
  const moment = st.by === 'moment';
  const first = facts.episodes.get(q.asked === 'once' ? facts.from : episode);
  if (!first) return WAITING;
  const people = inAt(first);
  const w = windowOf(q, q.asked === 'once' ? facts.from : episode, facts);
  const list = w.eps.map((n) => facts.episodes.get(n));
  const ready = w.ended && list.every((e) => !!e && (moment ? e.events !== null : e.out !== null));
  if (!ready) return WAITING;
  const each = {};
  for (const id of people) {
    if (moment) {
      const c = list.reduce((n, e) => n + (tally(e, st.moment).get(id) || 0), 0);
      each[id] = st.take === 'count' ? known([], c) : known([c > 0 ? 'yes' : 'no']);
    } else {
      const out = list.some((e) => goneIn(st, e).includes(id));
      each[id] = known([(how === 'results:out' ? out : !out) ? 'yes' : 'no']);
    }
  }
  return { state: 'known', right: [], each };
}

/** A13: the key's questions a trivia answer ({ id: option }) named, by id; an episode's questions the same. */
const triviaNamed = (v, a, who) => (isObj(a) ? Object.keys(v.each).filter((id) => hadIn(v, a, id, who) !== undefined) : []);
/** What somebody has for one of them: their own, or what was filled in where they left an award and picked others (awards/ballot.js withLeft). `who`: their seat. */
function hadIn(v, a, id, who) {
  const t = v.each[id];
  if (t.award) return withLeft([t.award], a, who).had[id];
  return Object.prototype.hasOwnProperty.call(a, id) ? a[id] : undefined;
}
/** A13: which of a trivia answer's questions are right (one of the key's options; an episode's question can have more than one), and what they come to. */
const roundRight = (v, a, who) => triviaNamed(v, a, who).filter((id) => v.each[id].right.includes(hadIn(v, a, id, who)));
const triviaRight = (v, a, who) => roundRight(v, a, who).length;
const roundWorth = (v, a, who) =>
  roundRight(v, a, who).reduce((n, id) => {
    const t = v.each[id];
    const own = isObj(t.worths) ? t.worths[hadIn(v, a, id, who)] : undefined;
    return n + (isNum(own) ? own : isNum(t.worth) ? t.worth : 1);
  }, 0);

/** A number the verdict is about (a count), else null. */
const valueOf = (v) => (v && v.state === 'known' && isNum(v.value) ? v.value : null);

/** The right answers for an answer kind, from a verdict (a choice's options matched to what happened; an over/under to its
 *  line). Null when nothing is right (still to settle, off, or right on the line). */
function rightAnswers(q, v, facts) {
  if (!v || v.state !== 'known') return null;
  // A14 part 1: the players' own answers are right as they were given (a choice's option, a person's or group's id, yes or no).
  if (q.settle && q.settle.by === 'players') return v.right.length ? v.right : null;
  const value = valueOf(v);
  if (q.answer === 'overUnder') {
    // L3 part 3b: a game's own line, the one it played by (gameVerdict's).
    const line = isNum(v.line) ? v.line : q.line;
    if (value === null || !isNum(line) || value === line) return null;
    return [value > line ? 'over' : 'under'];
  }
  if (q.answer === 'choice') {
    const opts = Array.isArray(q.options) ? q.options : [];
    let right;
    // A count's range (never who it happened to most, whose verdict carries the top count too), a yes or no, or names.
    if (NUMBERS.includes(`${q.settle.by}:${q.settle.take}`)) {
      // A14 part 7: an outside number's ranges go to a tenth (a rating).
      const decimals = q.settle.by === 'outside';
      right = value === null ? [] : opts.filter((o) => { const r = optionRange(o, decimals); return r && value >= r.min && value <= r.max; });
    } else if (v.right.length && v.right.every((r) => YES_NO.includes(r))) right = opts.filter((o) => v.right.includes(norm(o)));
    else {
      // Names: the people who were right, and the groups they were on (which tribe won).
      const name = (id) => norm(facts && facts.names && facts.names.has(id) ? facts.names.get(id) : id);
      const names = new Set(v.right.map(name));
      for (const g of v.groups || []) names.add(norm(facts && facts.groupNames && facts.groupNames.has(g) ? facts.groupNames.get(g) : g));
      right = opts.filter((o) => names.has(norm(o)));
    }
    return right.length ? right : null;
  }
  if (q.answer === 'number') return value === null ? null : [];
  if (q.answer === 'group') return v.groups && v.groups.length ? v.groups : null;
  return v.right;
}

/** One answer's picks: a person or group answer's ids (one, or a list), else the answer itself. */
const picks = (q, a) => (NAMES.includes(q.answer) ? (Array.isArray(a) ? a : [a]).filter((x) => typeof x === 'string' && x) : [a]);
const key = (q, x) => (NAMES.includes(q.answer) ? x : norm(x));
/** A question about each person, as each one's: the same question without `each`; a pairs question's pair, as naming who
 *  outlasts (A8). */
const baseOf = (q) => {
  const b = { ...q };
  delete b.each;
  delete b.confidence;
  if (q.answer === 'pairs') Object.assign(b, { answer: 'person', pick: 1 });
  return b;
};
/** The answers given for one person (or pair), of a question about each ({ key: answer } each), as that one's own. */
const eachAnswers = (answers, id, q) =>
  answers.filter((a) => isObj(a.answer) && Object.prototype.hasOwnProperty.call(a.answer, id)).map((a) => ({ playerId: a.playerId, answer: pickOf(q, a.answer[id]) }));
/** L3 part 2f part 2: one game's pick of a question about each game, as its answer (ranked by confidence: { answer, confidence }). */
const pickOf = (q, x) => (q && q.confidence === true && isObj(x) ? x.answer : x);
/** A confidence pick's rank (L3 part 2f part 2), 0 when it has none. */
const confidenceOf = (x) => (isObj(x) && Number.isInteger(x.confidence) && x.confidence > 0 ? x.confidence : 0);
/** A wagered question as the answer it's on (A8): the same question without its wager. */
const unwagered = (q) => { const b = { ...q }; delete b.wager; return b; };
/** An answer's stake held to what the question allows (A9: any of your points, 'total', as the answer was checked when it was
 *  given: answerProblem's `most`): a wager's, and (C6 part 2) a ticket's. */
const stakeOf = (q, a) => {
  const stake = Number.isInteger(a.stake) ? Math.max(0, a.stake) : 0;
  return Number.isInteger(q.wager) ? Math.min(stake, q.wager) : stake;
};
/** A wagered answer (A8), as { answer, stake }. */
const betOf = (q, a) => (isObj(a) && 'answer' in a ? { answer: a.answer, stake: stakeOf(q, a), ...(Array.isArray(a.each) ? { each: a.each } : {}) } : null);
/** What's on each name of a split bet, in its picks' order: the chips put on each (`each`, the two piles as they were made), or an even
 *  share of the stake for a bet made before there were any. Never a share that doesn't add up to the stake. */
const sharesOf = (bet) => {
  const n = bet.answer.length;
  const own = Array.isArray(bet.each) && bet.each.length === n && bet.each.every((x) => Number.isInteger(x) && x > 0) && bet.each.reduce((t, x) => t + x, 0) === bet.stake;
  return own ? bet.each : bet.answer.map(() => bet.stake / n);
};
/** C6 part 2: a ticket's answer, as { legs, stake } with its stake held to what the question allows (as a wager's: betOf), or null. */
const ticketBet = (q, a) => (isObj(a) && Array.isArray(a.legs) ? { legs: a.legs.filter((id) => typeof id === 'string'), stake: stakeOf(q, a) } : null);
/**
 * How a ticket (C6 part 2) stands in one window, from its legs (`legs`: [{ q, v, answers }], each of the questions it's built from, its
 * verdict there and its answers): waiting while any of them is; then, for each one who built one (`answers`), whether it won: every
 * leg they put on it right (true), any wrong or left blank (false), or none that counted (null: every one off or void, the stake back).
 * A leg that doesn't count (off, or a void pick) drops out, and the ticket rides on the rest. { state: 'known', tickets: { playerId:
 * { right, legs (how many right) } } }.
 */
function ticketVerdict(q, legs, answers, facts) {
  if (!legs.length || legs.some((l) => !l.v || l.v.state === 'waiting')) return WAITING;
  const byId = new Map(legs.map((l) => [l.q.id, l]));
  const tickets = {};
  for (const a of answers) {
    const bet = ticketBet(q, a.answer);
    if (!bet) continue;
    let lost = false;
    let n = 0;
    const parts = [];
    for (const id of bet.legs) {
      const l = byId.get(id);
      if (!l || l.v.state !== 'known') continue;
      const mine = l.answers.find((x) => x.playerId === a.playerId);
      if (!mine) {
        lost = true;
        continue;
      }
      // A push (right on the line, a choice nothing matched: nothing right to be) doesn't count either way, as a leg that's off.
      if (l.q.answer !== 'number' && !rightAnswers(l.q, l.v, facts)) continue;
      const r = isRight(l.q, l.v, mine, l.answers, facts);
      if (r === false) lost = true;
      else if (r === true) {
        n++;
        parts.push({ q: l.q, could: l.v.could, answer: l.q.wager ? (betOf(l.q, mine.answer) || {}).answer : mine.answer });
      }
    }
    tickets[a.playerId] = { right: lost ? false : n > 0 ? true : null, legs: n, ...(q.odds === 'likely' && !lost && n > 0 ? { times: ticketTimes(parts, q.legs && q.legs.most) } : {}) };
  }
  return { state: 'known', right: [], tickets };
}
/** A split as it's compared (A8): its numbers, most first ("5-2-1"). */
const splitOf = (a) => (Array.isArray(a) && a.every((n) => Number.isInteger(n)) ? a.filter((n) => n > 0).sort((x, y) => y - x).join('-') : null);
/** An order's (A8) places right: each one in its place, or within `within` of it (ties share a block of places). */
function inPlace(q, v, list) {
  const places = (v && v.places) || {};
  const within = Number.isInteger(q.within) ? q.within : 0;
  return (Array.isArray(list) ? list : []).filter((id, i) => { const p = places[id]; return !!p && i >= p[0] - within && i <= p[1] + within; }).length;
}
/** What one answer of A8's kinds earns, by the verdict: an order its places right; confidence each right one's weight (its
 *  rank from the bottom); chips the chips on right ones; a split exactly right. In points. */
function earned(q, v, a, facts) {
  const pts = isNum(q.points) ? q.points : 0;
  if (q.answer === 'order') return inPlace(q, v, a) * pts;
  if (q.answer === 'split') return splitOf(a) !== null && splitOf(a) === v.right[0] ? pts : 0;
  const right = new Set(rightAnswers(q, v, facts) || []);
  if (q.answer === 'confidence') {
    const list = Array.isArray(a) ? a : [];
    const top = isInt(q.pick) ? q.pick : list.length;
    // Each right one's weight is the one multiplier piece's 'rank' (C3): its place from the bottom.
    return list.reduce((n, id, i) => n + (right.has(id) ? Seq.factorOf({ on: 'rank' }, { rank: top - i }) * pts : 0), 0);
  }
  if (q.answer === 'chips') return isObj(a) ? Object.entries(a).reduce((n, [id, c]) => n + (right.has(id) && isInt(c) ? c * pts : 0), 0) : 0;
  return 0;
}
const isInt = (v) => Number.isInteger(v) && v >= 0;
/** A8's answer kinds, scored by earned(). */
const MORE = ['order', 'confidence', 'chips', 'split'];

/**
 * What each answer to one question (on one episode) earns, by its verdict: a right answer its points; a person or group
 * answer its points for each one right; a number the closest's (ties all), right or not. A question about each person: its
 * points for each person answered right (a number, the closest for each person). Nothing until it's settled.
 */
function pointsFor(q, v, answers, facts) {
  const out = new Map();
  if (!v || v.state !== 'known') return out;
  // C6 part 2: a ticket, its stake times what it pays for the legs it won on (each one doubling it, by default), or the stake lost.
  if (q.answer === 'ticket') {
    const t = ticketOf(q);
    for (const a of answers) {
      const bet = ticketBet(q, a.answer);
      const o = bet && isObj(v.tickets) ? v.tickets[a.playerId] : null;
      if (!o || o.right === null || !(bet.stake > 0)) continue;
      const n = o.right ? (t.likely ? Math.round(bet.stake * (o.times - 1)) : Seq.round(bet.stake * t.pays(o.legs))) : -bet.stake;
      out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  // A13: trivia, its points for each of the key's questions answered right; an episode's questions, for each settled so far.
  if (isRound(q)) {
    if (!isObj(v.each)) return out;
    const pts = isNum(q.points) ? q.points : 0;
    for (const a of answers) {
      const n = roundWorth(v, a.answer, a.playerId);
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n * pts);
    }
    return out;
  }
  if (q.each || q.answer === 'pairs') {
    if (!isObj(v.each)) return out;
    const base = baseOf(q);
    // L3 part 2f part 2: ranked by confidence, a right pick worth its rank times the question's points.
    const ranked = q.each === 'game' && q.confidence === true;
    const mine = new Map(answers.map((a) => [a.playerId, a.answer]));
    for (const [id, pv] of Object.entries(v.each)) {
      pointsFor(ranked ? { ...base, points: 1 } : base, pv, eachAnswers(answers, id, q), facts).forEach((n, pid) => {
        const got = ranked ? n * confidenceOf(mine.get(pid)[id]) * (isNum(q.points) ? q.points : 0) : n;
        if (got) out.set(pid, (out.get(pid) || 0) + got);
      });
    }
    return out;
  }
  // L4 part 2: a bracket's right picks, round by round.
  if (q.answer === 'bracket') {
    for (const a of answers) {
      const n = Bracket.bracketPoints(q, v.bracket || null, a.answer);
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  if (MORE.includes(q.answer)) {
    for (const a of answers) {
      const n = earned(q, v, a.answer, facts);
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  if (q.wager) {
    // A wager (A8): right, its points and the stake; wrong, the stake lost; nothing either way when nothing's right (off, or
    // right on the line). Round e3b: at a fixed payout (odds a number), the stake times one less than it returns (the sequence's
    // stakes; windowPoints sends one through wagerParts, and this says the same for anything that reads it straight).
    const base = unwagered(q);
    if (!rightAnswers(base, v, facts)) return out;
    for (const a of answers) {
      const bet = betOf(q, a.answer);
      const wins = bet && (isNum(q.odds) || q.odds === 'likely') ? timesOf(q, v.could, bet.answer) - 1 : 1;
      // A void pick (A6 on F3: its group didn't play as offered) stakes nothing either way.
      if (!bet || voided(base, v, bet.answer)) continue;
      const ok = isRight(base, v, { playerId: a.playerId, answer: bet.answer }, [], facts);
      const n = ok ? (isNum(q.points) ? q.points : 0) + (wins === 1 ? bet.stake : Seq.round(bet.stake * wins)) : -bet.stake;
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  const pts = isNum(q.points) ? q.points : 0;
  if (q.answer === 'number') {
    const value = valueOf(v);
    const given = answers.filter((a) => isNum(a.answer));
    if (value === null || !given.length) return out;
    // A14 part 7: how far off, to a millionth, so two guesses a tenth either side of a rating tie (8.2 and 8.4 on an 8.3 aren't
    // 0.0999... and 0.1000...1 apart); a count's are whole numbers, as before.
    const gap = (a) => Math.round(Math.abs(a.answer - value) * 1e6) / 1e6;
    // C4: within `within` of it, each answer on its own (0: exactly); else the closest (ties all).
    if (isInt(q.within)) {
      for (const a of given) if (gap(a) <= q.within) out.set(a.playerId, (out.get(a.playerId) || 0) + pts);
      return out;
    }
    const best = Math.min(...given.map(gap));
    for (const a of given) if (gap(a) === best) out.set(a.playerId, (out.get(a.playerId) || 0) + pts);
    return out;
  }
  if (isSum(q.settle)) {
    for (const a of answers) {
      const n = Seq.round(sumOf(q, v, a.answer) * pts);
      if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n);
    }
    return out;
  }
  const right = rightAnswers(q, v, facts);
  if (!right) return out;
  const rightSet = new Set(right.map((r) => key(q, r)));
  for (const a of answers) {
    const mine = [...new Set(picks(q, a.answer))];
    const n = mine.filter((x) => rightSet.has(key(q, x))).length;
    if (n) out.set(a.playerId, (out.get(a.playerId) || 0) + n * pts);
  }
  return out;
}

/** Whether one answer (`mine`, one of `answers`) was right: null until it's settled; a number, whether it was the closest; a
 *  question about each person, whether any of theirs was. */
function isRight(q, v, mine, answers, facts) {
  if (!v || v.state !== 'known') return null;
  // C6 part 2: a ticket won, lost, or none of its legs counted (as its verdict has it).
  if (q.answer === 'ticket') {
    const o = isObj(v.tickets) ? v.tickets[mine.playerId] : null;
    return o ? o.right : null;
  }
  // A void answer (A6 on F3: a group that didn't play the episode as it was offered) is neither right nor wrong.
  if (voided(q, v, q.wager ? (betOf(q, mine.answer) || {}).answer : mine.answer, mine.playerId)) return null;
  // A13: trivia is right when any of its questions are (a life rides on getting one).
  if (isRound(q)) return isObj(v.each) && triviaRight(v, mine.answer, mine.playerId) > 0;
  if (q.each || q.answer === 'pairs') {
    if (!isObj(v.each) || !isObj(mine.answer)) return false;
    const base = baseOf(q);
    return Object.entries(v.each).some(
      ([id, pv]) => Object.prototype.hasOwnProperty.call(mine.answer, id) && !!isRight(base, pv, { playerId: mine.playerId, answer: pickOf(q, mine.answer[id]) }, eachAnswers(answers, id, q), facts)
    );
  }
  // A8's kinds: anything earned (an order's place, a confidence pick or a chip on someone right, the split).
  if (MORE.includes(q.answer)) return earned({ ...q, points: 1 }, v, mine.answer, facts) > 0;
  // L4 part 2: a bracket, as A8's kinds: any right pick.
  if (q.answer === 'bracket') return Bracket.bracketPoints({ ...q, points: 1 }, v.bracket || null, mine.answer) > 0;
  if (q.wager) {
    const bet = betOf(q, mine.answer);
    return !!bet && !!isRight(unwagered(q), v, { playerId: mine.playerId, answer: bet.answer }, [], facts);
  }
  if (q.answer === 'number') return pointsFor(q, v, answers, facts).has(mine.playerId);
  const right = rightAnswers(q, v, facts);
  if (!right) return false;
  const set = new Set(right.map((r) => key(q, r)));
  return picks(q, mine.answer).some((x) => set.has(key(q, x)));
}

/** What a shrinking call (A9) is worth: its points less `shrink.points` for each episode of the game that had started when it was
 *  made (`late`), or each change made once the game had started (`changes`: a first answer made then is one), never below 0 (the
 *  sequence's shrink). */
function shrunk(q, worth, a) {
  const sh = q.shrink;
  if (!isObj(sh) || !isNum(sh.points)) return worth;
  const n = sh.per === 'change' ? (a && Number.isInteger(a.changes) ? a.changes : 0) : a && Number.isInteger(a.late) ? a.late : 0;
  return Seq.shrink(worth, sh.points, n);
}

/**
 * What each answer to one question earns on one window, with A9's ways of combining: `o.worth`, the window's points (a rollover's
 * jackpot added; its points by default); a share (split: the worth is a pot split between everyone right, by what each would have
 * earned; only: a right answer scores only when nobody else's does); a shrinking call (each answer's `late` or `changes`). Answers:
 * [{ playerId, answer, late?, changes? }]. C6: a wager's stake is a line beside the question's points, which combine as they would
 * without it (wagerParts); a wager on its own, at even money, is A8's (pointsFor, as it always was). A question with none of these earns exactly
 * pointsFor's. C2 part 3: the grading here (each answer's right ones, a unit each: `units`; which right pick who named), the lines
 * and their combining the scoring sequence's (Seq.windowLines at each answer's worth, Seq.split, Seq.only, Seq.onlyEach). C2 part 4:
 * a shrinking call that's shared, each answer's units at what its call is worth, then the share (a split, each divided between
 * everyone right by their units; only, the only one right keeping theirs).
 */
function windowPoints(q, v, answers, facts, o) {
  const worth = o && isNum(o.worth) ? o.worth : q.points;
  // A14 part 2: the bot's call on the window, for a question played against it.
  const call = beatCall(q, v, o);
  if (q.wager) {
    // A8's wager, alone at even money: pointsFor, every read as it was. C6: anything beside it, its points and its stakes apart.
    // (Kept apart on purpose: routing it through wagerParts grades the same numbers, its lines in another order.) Round e3b: a
    // fixed payout (odds a number) isn't 'even', so it goes through wagerParts and the sequence's stakes.
    if (call === undefined && !q.share && !q.shrink && !q.rollover && ((q.odds || ODDS) === 'even' || q.answer === 'ticket') && worth === q.points) return pointsFor(q, v, answers, facts);
    const parts = wagerParts(q, v, answers, facts, o);
    return Seq.plus(parts.points, parts.stakes);
  }
  if (call === undefined && !q.share && !q.shrink && worth === q.points) return pointsFor(q, v, answers, facts);
  // Each answer's right ones, at a point each (every kind's points are its points times these); against the bot, those it didn't get.
  const units = call === undefined ? pointsFor({ ...q, points: 1 }, v, answers, facts) : beatUnits(q, v, answers, facts, call);
  const mine = new Map(answers.map((a) => [a.playerId, a]));
  // C2 part 4: a shrinking call that's shared, each answer at what its call is worth (step 2), then shared (step 4).
  const at = q.shrink ? (pid) => shrunk(q, worth, mine.get(pid)) : worth;
  if (q.share === 'split') return Seq.split(at, units);
  if (q.share === 'only') {
    // A person or group answer (A9 part 2, part 1's open item, decided): each right pick nobody else named scores, so two players
    // each alone on a different right one (the final three, a double boot) both do. Anything else: the only player right.
    if (NAMES.includes(q.answer) && !q.each) {
      const rightSet = new Set((rightAnswers(q, v, facts) || []).map((r) => key(q, r)));
      // A14 part 2: against the bot, a right pick it named too is nobody's.
      if (call !== undefined) for (const x of picks(q, call)) rightSet.delete(key(q, x));
      const by = new Map();
      for (const a of answers) {
        for (const x of new Set(picks(q, a.answer))) {
          const k = key(q, x);
          if (rightSet.has(k)) by.set(k, [...(by.get(k) || []), a.playerId]);
        }
      }
      return Seq.onlyEach(at, by);
    }
    return Seq.only(at, units);
  }
  return Seq.windowLines(units, (pid) => shrunk(q, worth, mine.get(pid)));
}

/**
 * C6, money: a wagered question's stakes in one window, as lines apart from its points (Seq.stakes: even money, the pool, or (round
 * e3b) a fixed payout: odds a number, what a right stake returns, times). Each
 * answer's stake (held to the wager: betOf) on its answer, right or wrong; a stake of 0, or a void pick (A6 on F3: its group didn't
 * play as offered), isn't one. Nothing either way until it's settled, or when nothing's right (off, or right on the line): every
 * stake comes back, A8's fallback, and a voided question's (a format change nobody announced) the same.
 */
function stakeLines(q, v, answers, facts) {
  const base = unwagered(q);
  if (!v || v.state !== 'known' || !rightAnswers(base, v, facts)) return new Map();
  const bets = [];
  const shares = [];
  const sp = splitBet(q);
  // Paying by how likely it is, each bet pays its own answer's.
  const likely = q.odds === 'likely';
  const pays = (pick) => (likely ? { times: timesOf(q, v.could, pick) } : {});
  for (const a of answers) {
    const bet = betOf(q, a.answer);
    if (!bet || !(bet.stake > 0)) continue;
    // A split bet (splitBet): what's on each of its picks (sharesOf) a bet of its own at the split's payout (a void pick's share neither
    // won nor lost).
    if (sp && Array.isArray(bet.answer)) {
      const each = sharesOf(bet);
      for (const [i, pick] of bet.answer.entries()) {
        if (voided(base, v, pick)) continue;
        shares.push({ playerId: a.playerId, stake: each[i], right: !!isRight(base, v, { playerId: a.playerId, answer: pick }, [], facts), ...pays(pick) });
      }
      continue;
    }
    if (voided(base, v, bet.answer)) continue;
    bets.push({ playerId: a.playerId, stake: bet.stake, right: !!isRight(base, v, { playerId: a.playerId, answer: bet.answer }, [], facts), ...pays(bet.answer) });
  }
  const lines = Seq.stakes(bets, q.odds || ODDS);
  return shares.length ? Seq.plus(lines, Seq.stakes(shares, sp.odds)) : lines;
}
/** A split bet's losing shares in one window, by seat (Map playerId -> what its wrong picks staked): what the bonus bets cover, though
 *  the bet's line may be a win (one pick right pays more than the other's share lost). Empty for a question with no split. */
function splitLost(q, v, answers, facts) {
  const out = new Map();
  const sp = splitBet(q);
  const base = unwagered(q);
  if (!sp || !v || v.state !== 'known' || !rightAnswers(base, v, facts)) return out;
  for (const a of answers) {
    const bet = betOf(q, a.answer);
    if (!bet || !(bet.stake > 0) || !Array.isArray(bet.answer)) continue;
    const each = sharesOf(bet);
    for (const [i, pick] of bet.answer.entries()) {
      if (voided(base, v, pick) || isRight(base, v, { playerId: a.playerId, answer: pick }, [], facts)) continue;
      out.set(a.playerId, Seq.round((out.get(a.playerId) || 0) + each[i]));
    }
  }
  return out;
}
/**
 * C6: a wagered question's lines in one window, its points and its stakes apart: the points as the question earns them without its
 * stake (each answer's call, at the window's worth, shared, rolled over or shrunk as it says: windowPoints on the unwagered question),
 * and the stakes (stakeLines). The scoring sequence's order: the stake is a line of its own beside the points, never shared, carried
 * or shrunk; a parlay then multiplies both (the grade's).
 */
function wagerParts(q, v, answers, facts, o) {
  const calls = [];
  for (const a of answers) {
    const bet = betOf(q, a.answer);
    if (bet) calls.push({ ...a, answer: bet.answer });
  }
  return { points: windowPoints(unwagered(q), v, calls, facts, o), stakes: stakeLines(q, v, answers, facts) };
}
/**
 * Round e3b, bonus bets: one window's losing stakes by seat (Map playerId -> the stake lost), read from the stake lines themselves,
 * never guessed from a total: a wager's wrong stake is its own line, less than 0 (stakeLines: even money, a fixed payout and the pool
 * alike lose the stake); a ticket's is its stake where its verdict says it lost. A stake that didn't count isn't lost (the question
 * off, a void pick, the pool with nobody right, a ticket none of whose legs counted), and nothing is until the window's settled.
 */
function lostStakes(q, v, answers, facts) {
  const out = new Map();
  if (!v || v.state !== 'known') return out;
  if (q.answer === 'ticket') {
    for (const a of answers) {
      const bet = ticketBet(q, a.answer);
      const o = bet && isObj(v.tickets) ? v.tickets[a.playerId] : null;
      if (o && o.right === false && bet.stake > 0) out.set(a.playerId, (out.get(a.playerId) || 0) + bet.stake);
    }
    return out;
  }
  if (q.wager === undefined) return out;
  // A split's wrong shares are lost whatever its line says (splitLost); any other bet's loss is its line, less than 0.
  const split = splitLost(q, v, answers, facts);
  stakeLines(q, v, answers, facts).forEach((n, pid) => {
    if (!split.has(pid) && n < 0) out.set(pid, (out.get(pid) || 0) - n);
  });
  split.forEach((n, pid) => out.set(pid, (out.get(pid) || 0) + n));
  return out;
}
/**
 * Round e3b: what each seat's bonus bets cover of one episode's losing stakes (`lost`: Map playerId -> their sum that episode, from
 * lostStakes over its windows), as the line the grade adds for it under BONUS_LINE's window: Map playerId -> covered (the wallet's:
 * all of them, up to the bonus), only for seats with something covered. Nothing for a bank without bonus bets (`bank`: bankOf's).
 */
function bonusCover(lost, bank, shares) {
  const out = new Map();
  const t = Wallet.terms(bank);
  if (!t.bonus) return out;
  lost.forEach((n, pid) => {
    // `shares`: the losing stakes' bonus share by seat (each stake held to the bank's `one`: Wallet.share), left out all of them.
    const c = Seq.round(Wallet.covered(n, t, shares ? shares.get(pid) : undefined));
    if (c > 0) out.set(pid, c);
  });
  return out;
}
/** A stake's bonus share (the user, 2026-12-12): the most of it the episode's bonus bets can take, held to the bank's most on one
 *  bet (`one`); the rest of it is the bank's. All of it when the bank has no such most. */
const bonusShare = (n, bank) => Wallet.share(n, bank);
/** Round e3b: what a seat's bonus bets have covered so far, by episode: Map episode -> covered, from the grade's `earned` (its
 *  BONUS_LINE windows). What stakeMost needs of an episode some of whose stakes are still to settle (the cover it has left). */
function bonusCovered(earned, me) {
  const out = new Map();
  const pre = `${BONUS_LINE}|`;
  for (const [key, by] of earned || []) {
    if (!key.startsWith(pre) || !by || typeof by.get !== 'function') continue;
    const n = by.get(me);
    const ep = Number(key.slice(pre.length));
    if (n > 0 && Number.isInteger(ep)) out.set(ep, n);
  }
  return out;
}

/**
 * Who's right on every leg of a parlay (A9) in one window: legs [{ q, v, answers }] (each leg's verdict and its answers there).
 * Every leg settled and right for them; a leg that didn't count (off) or that they left blank breaks it.
 */
function allRight(legs, facts) {
  if (!legs.length || legs.some((l) => !l.v || l.v.state !== 'known')) return new Set();
  const first = legs[0].answers.map((a) => a.playerId);
  return new Set(first.filter((pid) => legs.every((l) => {
    const mine = l.answers.find((a) => a.playerId === pid);
    return !!mine && isRight(l.q, l.v, mine, l.answers, facts) === true;
  })));
}

/**
 * L3 part 2f part 2: what's wrong with an answer to a question about each game ({ [eventId]: answer }: ranked by confidence, each
 * { answer, confidence }, the ranks each used once, from 1 to the episode's games), or null. `faces`: each game of the episode by its
 * event id, with its sides (a side answer's faces), or null when it isn't read. A pick for a game that's started is the server's to
 * keep as it was (answers.ts).
 */
function eachGameProblem(q, value, faces) {
  if (!isObj(value)) return 'An answer for each game: { game: answer }';
  const ids = Object.keys(value);
  if (!ids.length) return 'Answer for a game';
  const games = faces instanceof Map ? faces : null;
  if (games && ids.some((id) => !games.has(id))) return 'Answer only for its games';
  const base = baseOf(q);
  const most = games ? games.size : null;
  const ranks = [];
  for (const id of ids) {
    const x = value[id];
    if (q.confidence === true) {
      if (!isObj(x) || !('answer' in x)) return 'Your pick and how sure you are: { answer, confidence }';
      if (!(Number.isInteger(x.confidence) && x.confidence >= 1 && (most === null || x.confidence <= most))) return most === null ? 'Confidence is a whole number, 1 or more' : `Confidence is 1 to ${most}`;
      ranks.push(x.confidence);
    }
    const p = answerProblem(base, pickOf(q, x), games ? games.get(id) || null : null);
    if (p) return p;
  }
  if (new Set(ranks).size !== ranks.length) return 'Use each confidence once';
  return null;
}

/**
 * Round e3b: why a stake is over its most, in words that say which limit it hit (`p`: stakeParts' answer for a stake asked each
 * episode beside a bank with bonus bets or a limit an episode): how many bonus bets it can still use, and what can come from the
 * bank, held either by the episode's limit ("this episode") or by what's left in the bank. "Stake 0 to 150: 100 bonus bets and up to
 * 50 from your bank this episode".
 */
function stakeLimitWords(p) {
  const head = p.most > 0 ? `Stake 0 to ${p.most}` : 'Stake 0';
  const bonus = p.bonus > 0 ? `${p.bonus} free` : p.terms && p.terms.bonus ? 'none of your free chips left' : null;
  const bank = p.by === 'limit'
    ? p.bank > 0 ? `up to ${p.bank} from your bank this episode` : 'no more from your bank this episode'
    : p.bank > 0 ? `the ${p.bank} left in your bank` : 'nothing left in your bank';
  return `${head}: ${[bonus, bank].filter(Boolean).join(' and ')}`;
}

/**
 * Why an answer can't be given, or null: the shape each kind takes. `faces`: the ids a person or group answer can name (who's
 * still in, or your own team; the groups someone still in is on), or who a question about each person asks about, as a Set. A
 * person or group answer naming more than one is a list of different ones, at most its pick. A question about each person is
 * answered as { castawayId: answer }, for any of them.
 */
function answerProblem(q, value, faces, o) {
  // C6 part 2: a ticket, { legs: [the ids of its questions you put on it], stake }, its stake held as a wager's (below).
  if (q.answer === 'ticket') {
    const t = ticketOf(q);
    if (!t || !isObj(value) || !Array.isArray(value.legs)) return 'Your ticket and your stake: { legs: [questions], stake }';
    if (value.legs.some((id) => typeof id !== 'string' || !t.of.includes(id))) return "Put only this ticket's questions on it";
    if (new Set(value.legs).size !== value.legs.length) return 'Put each question on it once';
    if (value.legs.length < t.min || value.legs.length > t.max) return t.min === t.max ? `Put ${t.min} on it` : `Put ${t.min} to ${t.max} on it`;
    return answerProblem({ ...q, answer: 'yesNo' }, { answer: 'yes', stake: value.stake }, null, o);
  }
  if (q.wager) {
    // A8: { answer, stake }, the stake 0 to the wager; A9's 'total', 0 to your points as they stand (o.most; none given, any). C6:
    // beside a bank, a stake of up to the wager is held to what's left of the bank too (o.most). Round e3b: `o` may be stakeParts'
    // whole answer (its most, and what of it is bonus bets and what the bank's), so a stake over it is told which limit it hit.
    if (!isObj(value) || !('answer' in value)) return 'Your answer and your stake: { answer, stake }';
    // A split bet: two (up to its most) different picks. With what's on each (`each`: the chips), they add up to the stake; without, the
    // stake's shared evenly, each share at least its least, in its steps.
    const sp = splitBet(q);
    if (Array.isArray(value.answer) && value.answer.length !== 1) {
      if (!sp) return 'Bet on one';
      if (value.answer.length < 2 || value.answer.length > sp.most) return sp.most === 2 ? 'Split between two' : `Split between 2 to ${sp.most}`;
      if (value.each !== undefined) {
        if (!Array.isArray(value.each) || value.each.length !== value.answer.length || value.each.some((x) => !(Number.isInteger(x) && x > 0))) return 'Put a chip or more on each';
        if (value.each.reduce((t, x) => t + x, 0) !== value.stake) return "What's on each has to add up to the bet";
      } else if (Number.isInteger(value.stake) && value.stake > 0) {
        const n = value.answer.length;
        if (value.stake < n * sp.least) return `A split needs at least ${sp.least} on each: ${n * sp.least} or more`;
        if (value.stake % (n * sp.step) !== 0) return `A split shares its stake evenly: a stake in ${n * sp.step}s`;
      }
    }
    const left = o && isNum(o.most) ? Math.max(0, Math.floor(o.most)) : Infinity;
    const most = Number.isInteger(q.wager) ? Math.min(q.wager, left) : left;
    if (!(Number.isInteger(value.stake) && value.stake >= 0 && value.stake <= most)) {
      if (most === Infinity) return 'A stake is a whole number of points, 0 or more';
      // The question's own most (a wager of up to a number) says itself as it always did; so does a bank without the new rules.
      const limited = o && o.by && !(Number.isInteger(q.wager) && q.wager < left) ? stakeLimitWords(o) : null;
      if (limited) return limited;
      return most === 0 ? 'You have no points to stake yet: stake 0' : `Stake 0 to ${most} points`;
    }
    if (sp && Array.isArray(value.answer) && value.answer.length > 1) return answerProblem({ ...unwagered(q), pick: value.answer.length }, value.answer, faces);
    return answerProblem(unwagered(q), value.answer, faces);
  }
  // L3 part 2f part 2: a question about each game, `faces` each of the episode's games by event id with its sides (a Map).
  if (q.each === 'game') return eachGameProblem(q, value, faces);
  if (q.each) {
    if (!isObj(value)) return 'An answer for each person: { who: answer }';
    const ids = Object.keys(value);
    if (!ids.length) return 'Answer for someone';
    if (faces && ids.some((id) => !faces.has(id))) return 'Answer only for who is still in';
    const base = baseOf(q);
    for (const id of ids) {
      const p = answerProblem(base, value[id], null);
      if (p) return p;
    }
    return null;
  }
  switch (q.answer) {
    case 'person':
    case 'group': {
      const one = q.answer === 'group' ? 'a group' : 'someone';
      const list = Array.isArray(value) ? value : [value];
      if (!list.length || list.some((x) => typeof x !== 'string' || !x)) return `Name ${one}`;
      if (q.pick === 1 && Array.isArray(value) && value.length !== 1) return 'Name one';
      if (list.length > (q.pick || 1)) return `Name ${q.pick} at most`;
      if (new Set(list).size !== list.length) return 'Name each one once';
      if (faces && list.some((x) => !faces.has(x))) {
        if (q.answer === 'group') return 'Name a group someone still in is on';
        return q.from === 'team' ? 'Name someone on your team who is still in' : 'Name someone still in';
      }
      return null;
    }
    case 'yesNo': return YES_NO.includes(value) ? null : 'Yes or no';
    // L1 part 4b: a side of the game (a team's id), `faces` its sides.
    case 'side': {
      if (typeof value !== 'string' || !value) return 'Pick a side';
      return faces && !faces.has(value) && !(q.draw === true && value === DRAW) ? (q.draw === true ? 'Pick one of the sides, or a draw' : 'Pick one of the sides') : null;
    }
    // A14 part 7: an episode's rating, 0 to 10.
    case 'number': if (isObj(q.settle) && q.settle.by === 'outside') return isNum(value) && value >= 0 && value <= 10 ? null : 'A rating, 0 to 10';
      return isNum(value) && value >= 0 && value <= 100000 ? null : 'A number, 0 or more';
    case 'overUnder': return value === 'over' || value === 'under' ? null : 'Over or under';
    case 'choice': return Array.isArray(q.options) && q.options.includes(value) ? null : 'One of its options';
    // A8's kinds.
    case 'order':
    case 'confidence': {
      if (!Array.isArray(value) || !value.length || value.some((x) => typeof x !== 'string' || !x)) return 'Rank someone';
      if (value.length > (q.pick || 0)) return `Rank ${q.pick} at most`;
      if (new Set(value).size !== value.length) return 'Rank each one once';
      if (faces && value.some((x) => !faces.has(x))) return 'Rank only who is still in';
      return null;
    }
    case 'chips': {
      if (!isObj(value) || !Object.keys(value).length) return 'Put your chips on someone: { who: chips }';
      if (Object.values(value).some((c) => !isInt(c))) return 'Chips are whole numbers, 0 or more';
      const total = Object.values(value).reduce((a, b) => a + b, 0);
      if (total < 1 || total > q.chips) return `Spread 1 to ${q.chips} chips`;
      if (faces && Object.keys(value).some((x) => !faces.has(x))) return 'Chips only on who is still in';
      return null;
    }
    case 'split': {
      if (!Array.isArray(value) || !value.length || value.length > 20 || value.some((n) => !isInt(n))) return 'A split is a few whole numbers: [5, 2, 1]';
      const total = value.reduce((a, b) => a + b, 0);
      return total >= 1 && total <= 100 ? null : 'A split adds up to 1 to 100 votes';
    }
    case 'pairs': {
      // { "a|b": who outlasts } (the pair's ids, sorted), `faces` each pair's "a|b:id" for each one in it.
      if (!isObj(value) || !Object.keys(value).length) return 'Who outlasts whom: { pair: who }';
      if (faces && Object.entries(value).some(([k, id]) => !faces.has(`${k}:${id}`))) return 'Name one of the pair';
      return null;
    }
    // L4 part 2: each round's winners ({ round: [ids] }), `faces` the draw as it stands (bracketOf's), or none: the shape alone.
    case 'bracket': return Bracket.bracketProblem(value, isObj(faces) && !(faces instanceof Set) ? faces : null);
    case 'trivia': {
      // A13: { [trivia question id]: one of its options }, `faces` each of the round's questions' "id:option" (none: no round yet).
      if (!isObj(value) || !Object.keys(value).length) return 'Answer one of its questions: { question: option }';
      if (Object.values(value).some((o) => typeof o !== 'string' || !o)) return 'Each answer is one of its options';
      if (faces && !faces.size) return 'There are no trivia questions for this round';
      if (faces && Object.entries(value).some(([id, o]) => !faces.has(`${id}:${o}`))) return "Answer this round's questions, each with one of its options";
      return null;
    }
    case 'see': {
      // { [question id]: the choice's key }, `faces` each of the episode's "id:key" (none: they aren't there yet).
      if (!isObj(value) || !Object.keys(value).length) return 'Answer one of them: { question: a choice }';
      if (Object.values(value).some((o) => typeof o !== 'string' || !o)) return 'Each one is one of its choices';
      if (faces && !faces.size) return 'There are no questions for this episode yet';
      if (faces && Object.entries(value).some(([id, o]) => !faces.has(`${id}:${o}`))) return "Answer this episode's questions";
      return null;
    }
    default: return "This question isn't answered here";
  }
}

/**
 * The facts as they stood once episode `k` was in (A11 part 2b: a game of questions' race, cuts and lives walk its answers episode
 * by episode): the episodes through it, the phases begun by then, the season's end and finish only when it came by then
 * (`endedAt`), and the game over when its span's last is in. Each episode's own facts are as they stand now, so a corrected result
 * works the walk out again. What a window settled by `k` earns is what it earns in the walk's totals through `k`.
 */
function factsThrough(facts, k) {
  const upTo = (m) => (m instanceof Map ? new Map([...m].filter(([n]) => n <= k)) : m);
  const ended = !!facts.ended && Number.isInteger(facts.endedAt) && facts.endedAt <= k;
  const phases = facts.phases instanceof Map ? new Map([...facts.phases].filter(([, n]) => n <= k)) : facts.phases;
  return {
    ...facts,
    episodes: upTo(facts.episodes),
    over: ended || (facts.to !== null && k >= facts.to && facts.episodes.has(facts.to)),
    winner: ended ? facts.winner : null,
    ended,
    order: ended ? facts.order : null,
    jury: ended ? facts.jury : null,
    phases,
    seen: Number.isInteger(facts.seen) ? Math.min(facts.seen, k) : k,
    ...(facts.formatGroups ? { formatGroups: upTo(facts.formatGroups) } : {}),
    ...(facts.episodeFacts ? { episodeFacts: upTo(facts.episodeFacts) } : {}),
    ...(facts.unsureMoments ? { unsureMoments: upTo(facts.unsureMoments) } : {}),
    ...(facts.outside ? { outside: upTo(facts.outside) } : {}),
    // L3 part 2c: a sport's games, as known through k (a walk's week k never grades a later game's question).
    ...(facts.games instanceof Map ? { games: upTo(facts.games) } : {}),
    // L3 part 2f part 2: and each episode's games, by event id.
    ...(facts.slate instanceof Map ? { slate: upTo(facts.slate) } : {}),
    // L8 part 1's engine items, part 2: a league's playoffs, still being played for a week before the one their final was won in.
    ...(facts.playoffs && facts.playoffs.status === 'final' && !(Number.isInteger(facts.playoffs.wonAt) && facts.playoffs.wonAt <= k) ? { playoffs: { ...facts.playoffs, status: 'in' } } : {}),
  };
}

// ---- computer players (docs/PLAN-start-a-game-redo.md E1b) ----

/** The answer kinds a computer player gives (bot-logic.js answers). */
const BOT_ANSWERS = ['person', 'group', 'yesNo', 'number', 'overUnder', 'choice', 'order', 'confidence', 'chips', 'pairs', 'split', 'ticket', 'side', 'trivia', 'see', 'bracket'];
/** Whether a computer player answers this question: one of BOT_ANSWERS (staked too, a card's lines once the card's out, a host's too,
 *  and about each person or game: E1b), but not an over/under on the game's own line (read from ESPN as it opens). The gallery and
 *  the server (computer-players.ts botsPlay, through bot-logic.js) both read this one rule. */
function botAnswers(q) {
  // E1e: an over/under on a game's live line once it's out, and a number a game's final settles on the sport's scale, too.
  return !!q && BOT_ANSWERS.includes(q.answer);
}
/**
 * Why computer players don't play a game yet, or null: the one rule (the review, E1d). Start a game's Who's playing (start-gallery
 * botsFit), the capability tracker, Randomize's bots lock (roll.js) and, on a league, computer-players.ts botsPlay all read it: a
 * game in stages, squares, or a question they don't answer (Weekly Calls' calls are theirs: calls.ts).
 */
function botsWhy(spec) {
  const full = isObj(spec) ? fullSpec(spec) : null;
  if (!full) return null;
  // E1e: a game in stages, each stage a game they play (each stage's league seats them as the game's: stages.ts seatStage); squares,
  // dealt or picked (bot-logic.js squarePicks).
  const stages = Array.isArray(spec.stages) ? spec.stages : Array.isArray(full.stages) ? full.stages : null;
  if (stages) {
    for (const st of stages) {
      const why = isObj(st) && isObj(st.game) ? botsWhy(st.game) : null;
      if (why) return why;
    }
    return null;
  }
  const not = (full.ask || []).filter((q) => !isCalls(q)).find((q) => !botAnswers(q));
  return not ? `Bots don't answer "${not.ask || 'that question'}" yet` : null;
}
/** Whether a question's faces come from the server's facts (answers.ts factFaces): about each game, a trivia round, a side, a
 *  bracket. A person's answer and a computer player's are checked against the same ones. */
const fromFacts = (q) => isObj(q) && (q.each === 'game' || isRound(q) || q.answer === 'side' || q.answer === 'bracket');
/** E1e: whether a computer player reads a question from the server's facts: its faces (fromFacts), a game's live line kept as it
 *  opens, or a number a game's final settles (the sport's scale, from the season's finals and the line). */
const readsFacts = (q) => fromFacts(q) || (isObj(q) && (q.line === LINE_GAME || (q.answer === 'number' && isObj(q.settle) && q.settle.by === 'final')));
/** L3 part 2f part 2: whether a sport's game has started (`now` ms): over, or past its start, or not before it with no start known. */
const gameStarted = (g, now) => !!g && (g.status === 'off' || (g.listing && g.listing.startsAt ? Date.parse(g.listing.startsAt) <= now : g.status !== 'pre'));

/** What someone has staked on wagers of any of their points (A9) still to settle, by window ("question|episode"): points already on
 *  the line, so a new stake of them can't count them again. Step C6: beside a bank (`bank`), every stake. `answers`: the game's
 *  answer rows ({ playerId, question, episode, answer }), `verdicts` each window's as graded. (Was answers.ts's; a computer player's
 *  stake is held to it too.) */
function heldStakes(qs, answers, verdicts, me, bank) {
  const held = new Map();
  for (const a of answers) {
    const q = qs.find((x) => x.id === a.question);
    if (a.playerId !== me || !q || !drawsOnBank(q, bank)) continue;
    const key = `${q.id}|${q.asked === 'once' ? 0 : a.episode}`;
    const stake = a.answer && typeof a.answer === 'object' ? a.answer.stake : undefined;
    const v = verdicts.get(key);
    if (!v || v.state !== 'waiting' || !Number.isInteger(stake) || stake <= 0) continue;
    held.set(key, stake);
  }
  return held;
}
/** The most someone can stake on a wager of any of their points (A9) in a window (`key`): their points as they stand, less what's on
 *  the line in their other wagers of them still to settle (`held`, and `staking`: the ones this answer sends); at least 0.
 *  Round e3b: beside a bank with bonus bets or a limit an episode (`bank`: bankOf's; `covered`: bonusCovered's), stakeParts' most. */
function stakeMost(points, held, key, staking, bank, covered) {
  return stakeParts(points, held, key, staking, bank, covered).most;
}
/** A window's episode from its key ("question|episode"): 1 or more, or null for one asked once (0: outside any episode). */
const windowEpisode = (key) => {
  const n = Number(String(key).slice(String(key).lastIndexOf('|') + 1));
  return Number.isInteger(n) && n >= 1 ? n : null;
};
/**
 * The most someone can stake in a window (`key`), and what it's made of: { most, bonus (the bonus bets it can still use), bank (what
 * it can draw from the bank or the points: most - bonus), by (what holds the bank's part: 'limit', the episode's; 'balance', what's
 * left of it; null for a stake the new rules don't reach), terms (the wallet's: start, bonus, most) }.
 *   Without bonus bets or a limit an episode (`bank` null, or one with neither): exactly as it always was: the points as they stand
 *   less every other stake still on the line (`held`, and `staking`: the ones this answer sends, a stake taken back as 0), by null.
 *   With them (round e3b, the wallet's room), for the window's episode E:
 *     - the bank free: the points less, for each OTHER episode with stakes still to settle, what its bonus bets don't cover of them
 *       (its exposure: `covered`, Map episode -> what they've covered there already, bonusCovered's, for an episode partly
 *       settled), and less every stake still to settle on a question asked once;
 *     - the most: bonus + min(the episode's limit, or no limit; the bank free) - the seat's other stakes in E; whole, at least 0.
 *     - a question asked once (episode 0) has no bonus bets and no limit an episode: the bank free less the other stakes asked once.
 *   (An episode's windows all lock as it starts, so none of E's own stakes has settled while one of them can still be made; were
 *   one to, `covered` keeps the bank from being staked below zero, and the limit would count only what's still to settle.)
 */
function stakeParts(points, held, key, staking, bank, covered) {
  const t = Wallet.terms(bank);
  if (!t.bonus && t.most === null) {
    let most = points;
    for (const [k, n] of held) if (k !== key && !(staking && staking.has(k))) most -= n;
    for (const [k, n] of staking || []) if (k !== key) most -= n;
    most = Math.max(0, Math.floor(most));
    return { most, bonus: 0, bank: most, by: null, terms: t };
  }
  // Every other stake still on the line: what's stored, with this answer's in its place (a stake taken back: 0).
  const on = new Map(held);
  for (const [k, n] of staking || []) on.set(k, n);
  on.delete(key);
  const at = windowEpisode(key);
  const staked = new Map(at === null ? [] : [[at, 0]]);
  const shares = new Map(at === null ? [] : [[at, 0]]);
  for (const [k, n] of on) {
    if (!(n > 0)) continue;
    const ep = windowEpisode(k);
    staked.set(ep, (staked.get(ep) || 0) + n);
    // Each stake's bonus share, held to the bank's most on one bet (Wallet.share).
    shares.set(ep, (shares.get(ep) || 0) + Wallet.share(n, t));
  }
  const periods = [...staked].map(([period, n]) => ({ period, staked: n, share: shares.get(period) || 0, covered: period !== null && covered ? covered.get(period) || 0 : 0 }));
  const parts = Wallet.roomParts({ terms: t, balance: points, period: at, periods });
  return { ...parts, by: at === null ? null : parts.by, terms: t };
}

module.exports = { timesOf, ticketTimes, BOT_ANSWERS, botAnswers, botsWhy, fromFacts, readsFacts, gameStarted, heldStakes, stakeMost, stakeParts, lostStakes, splitLost, bonusCover, bonusShare, bonusCovered, WAITING, DRAW, lineKey, readsTimeline, verdictOf, rightAnswers, pointsFor, windowPoints, wagerParts, stakeLines, unwagered, ticketVerdict, allRight, shrunk, isRight, answerProblem, spanEpisodes, pairsFrom, pairKey, windowOf, factsThrough, botKey, botCall, botRight };
