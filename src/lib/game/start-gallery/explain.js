// How it plays (PLAN-create-a-game.md B5b, decisions 46 to 49): what a game's explainer says and draws, from its spec and the engine's
// own words, never typed per game. Its design round is docs/design-round/create-a-game-b5b-spec.md.
//
//   glanceOf(spec, part)      the strip: up to four beats, each { when, pic, n?, of?, answer?, line?, words }, in order: start (once:
//                             how you get them), each (your move each episode), watch (what scores), win (how you win); `just` when
//                             there's no move each episode (its watch beat is captioned Just watch); `repeats` the indices under
//                             the "every episode" bracket (null when nothing repeats). `part` is the page's word for one ("episode",
//                             a sport's "week" or "game").
//   readOf(verdict)           the engine's rules (check(spec).rules) under when they happen, by its own ruleAt: { start, each, win,
//                             odd }, each a list of sentences.
//   likeOf(row, rows)         "Like X, plus Y": the playable game with the same engine title (check(spec).short) whose parts are a
//                             subset of this one's, X its name, Y the parts it adds; null when there's none. A sheet of questions is
//                             only like one with the same questions.
//
// Pure CommonJS, like ./index.js; its types are in ./explain.d.ts.
'use strict';

const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const Num = (x) => {
  const w = NUM[x] || String(x);
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const lives = (x) => `${Num(x)} ${x === 1 ? 'life' : 'lives'}`;
const calls = (k) => (k === 1 ? 'One call' : `${Num(k)} calls`);

/** A budget where what was paid is what they cost (schema.js paidOf), and how many of them can be changed after an episode: none in a game of one. */
const paid = (get) => !!get.budget && get.budget.holds === 'paid';
const changesIn = (spec) => {
  if (spec.span && spec.span.from && spec.span.from === spec.span.to) return 0;
  const w = spec.extras && spec.extras.waivers;
  return w && w.windows ? n(w.windows.swaps) || 0 : 1;
};

/** The beats of one stretch of the game, from the spec's parts (the same parts its setup draws). Words stay at three or fewer. */
function beatsOf(spec) {
  if (!spec || typeof spec !== 'object') return [];
  const get = spec.get || {};
  const count = spec.count || {};
  const score = spec.score || {};
  const rank = spec.rank || {};
  const asks = Array.isArray(spec.ask) ? spec.ask.filter((q) => q && typeof q === 'object') : [];
  const out = [];
  // Once, before it starts: how you get them.
  if (get.by === 'draft') {
    const each = n(get.each);
    if (get.order === 'draw') out.push({ when: 'start', pic: 'dealt', n: each, words: 'Dealt at random' });
    else if (get.order === 'auction') out.push({ when: 'start', pic: 'bid', n: each, words: `Bid for ${each}` });
    else if (get.budget) out.push({ when: 'start', pic: 'buy', n: each, words: paid(get) ? `Pick ${each}` : `Buy ${each}` });
    else out.push({ when: 'start', pic: get.own === 'exclusive' ? 'snake' : 'draft', n: each, words: `Draft ${each}` });
  }
  if (get.by === 'squares') out.push({ when: 'start', pic: 'grid', n: n(get.grid), words: 'Take squares' });
  const once = asks.filter((q) => q.asked !== 'each');
  const each = asks.filter((q) => q.asked === 'each');
  // A call draws its kind of answer: an over/under's line, yes or no, a face.
  const callOf = (q) => (q ? { answer: q.answer || null, line: n(q.line) } : {});
  const ballot = asks.find((q) => q.awards === true);
  if (ballot && ballot.films) out.push({ when: 'start', pic: 'draft', words: 'Get dealt yours' });
  else if (ballot) out.push({ when: 'start', pic: 'ask', n: 1, words: 'Pick each award' });
  else if (once.length && !each.length) out.push({ when: 'start', pic: 'ask', n: once.length, ...callOf(once.length === 1 ? once[0] : null), words: calls(once.length) });
  if (Array.isArray(spec.stages) && spec.stages.length) out.push({ when: 'start', pic: 'stages', n: spec.stages.length, words: `${spec.stages.length} stages` });
  // Each episode: your move.
  if (get.budget && get.budget.trade) out.push({ when: 'each', pic: 'trade', words: 'Buy and sell' });
  // (What you paid holds: some of them can be changed after each episode, where there's another to come.)
  else if (paid(get)) {
    const some = changesIn(spec);
    if (some) out.push({ when: 'each', pic: 'trade', words: some >= get.each ? 'Change anybody' : `Change ${NUM[some] || some}` });
  }
  else if (n(count.start)) out.push({ when: 'each', pic: 'lineup', n: count.start, of: n(get.each), words: `Start ${count.start}` });
  if (get.by === 'pick') out.push({ when: 'each', pic: 'pick', n: n(get.each) || 1, words: score.means === 'staysIn' ? 'Pick who stays' : `Pick ${n(get.each) || 1}` });
  if (get.by === 'card') out.push({ when: 'each', pic: 'card', words: 'A new card' });
  if (each.length && !ballot) {
    const q = each[0];
    if (each.length === 1 && q.answer === 'confidence') out.push({ when: 'each', pic: 'rank', words: 'Rank them all' });
    else out.push({ when: 'each', pic: 'ask', n: each.length, ...callOf(each.length === 1 ? q : null), words: calls(each.length) });
  }
  // A game of calls the couch writes (no asks in its spec): your calls each episode.
  if (score.by === 'answers' && !asks.length && get.by === 'none') out.push({ when: 'each', pic: 'ask', words: 'Your calls' });
  // As you watch: what scores.
  if (score.by === 'moments') out.push({ when: 'watch', pic: 'moments', words: 'They score' });
  else if (score.by === 'stats') out.push({ when: 'watch', pic: 'stats', words: 'Their stats score' });
  else if (score.by === 'place') out.push({ when: 'watch', pic: 'place', words: score.reverse ? 'Out first scores' : '+1 a boot' });
  else if (score.by === 'survive') out.push({ when: 'watch', pic: n(score.lives) ? 'lives' : 'streak', n: n(score.lives), words: n(score.lives) ? lives(score.lives) : 'Streak +1' });
  else if (score.by === 'answers') out.push({ when: 'watch', pic: n(score.lives) ? 'lives' : 'right', n: n(score.lives), words: n(score.lives) ? `${lives(score.lives)}, shared` : ballot ? (ballot.films ? 'A point a win' : ballot.longShots ? '1 to 10 points' : 'A point each') : 'Right: points' });
  else if (score.by === 'lines') out.push({ when: 'watch', pic: 'tick', words: 'Tick it off' });
  else if (score.by === 'squares') out.push({ when: 'watch', pic: 'quarters', n: Array.isArray(score.pays) ? score.pays.length : null, words: 'Digits pay' });
  // To win.
  const race = rank.race && typeof rank.race === 'object' ? n(rank.race.to) : null;
  const win = race ? { pic: 'race', n: race, words: `First to ${race}` }
    : rank.by === 'matchups' ? { pic: 'h2h', words: rank.playoffs ? 'Win weeks, playoffs' : 'Win weeks' }
    : rank.by === 'coop' ? { pic: 'coop', words: 'Win together' }
    : rank.by === 'worth' ? { pic: 'worth', words: 'Most worth' }
    : rank.by === 'standing' && Array.isArray(rank.cut) ? { pic: 'cut', words: 'Lowest is out' }
    : rank.by === 'standing' ? { pic: 'standing', words: 'Last one in' }
    : score.by === 'lines' ? { pic: 'most', words: 'Most lines' }
    : score.by === 'survive' ? { pic: 'most', words: 'Longest streak' }
    : ballot && ballot.films ? { pic: 'most', words: 'Most awards' }
    : ballot && !ballot.longShots ? { pic: 'most', words: 'Most right' }
    : { pic: 'most', words: 'Most points' };
  out.push({ when: 'win', ...win });
  return out;
}

/** The strip: the beats, Just watch said in the watch beat's caption when there's no move each episode (PFD: a lone "Just watch"
 *  under Before read as "watch before it"), and the bracket over what repeats (only a move each episode repeats; a call made once
 *  doesn't). A game of one part (a sport's one game) repeats nothing. */
function glanceOf(spec, part, o) {
  const one = !!(o && o.one);
  const beats = beatsOf(spec);
  const move = beats.findIndex((b) => b.when === 'each');
  const watch = beats.findIndex((b) => b.when === 'watch');
  const just = move < 0 && beats.some((b) => b.when === 'start');
  const repeats = !one && move >= 0 ? [move, watch >= 0 ? watch : move] : null;
  return { beats, just, repeats, one, part: part || 'episode' };
}

/** The engine's rules by when they happen (its ruleAt); a rule without a part reads under Each episode. */
function readOf(verdict) {
  const at = { start: [], each: [], win: [], odd: [] };
  const rules = (verdict && Array.isArray(verdict.rules) && verdict.rules) || [];
  const parts = (verdict && Array.isArray(verdict.ruleAt) && verdict.ruleAt.length === rules.length && verdict.ruleAt) || null;
  rules.forEach((r, i) => {
    const p = parts ? parts[i] : 'each';
    (at[p] || at.each).push(r);
  });
  return at;
}

/** "Like X, plus Y": rows are { id, name, state, short, spec }. */
function likeOf(row, rows) {
  if (!row || !row.short || !row.short.line) return null;
  const parts = (r) => r.short.line.split(' · ').filter((p) => !/^(From |Game \d|Week \d)/.test(p));
  const asks = (r) => (Array.isArray(r.spec && r.spec.ask) ? r.spec.ask.map((q) => q && q.id).sort().join() : '');
  const mine = parts(row);
  let best = null;
  for (const k of rows || []) {
    if (k === row || k.id === row.id || k.state !== 'plays' || !k.short || k.short.title !== row.short.title || asks(k) !== asks(row)) continue;
    const theirs = parts(k);
    if (theirs.length >= mine.length || !theirs.every((p) => mine.includes(p))) continue;
    if (!best || theirs.length < parts(best).length) best = k;
  }
  if (!best) return null;
  return { like: best.name, plus: mine.filter((p) => !parts(best).includes(p)).join(' · ') };
}

module.exports = { beatsOf, glanceOf, readOf, likeOf };
