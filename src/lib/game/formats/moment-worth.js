// What a built moment is worth, by its kind (the user, 2026-12-30): the moments a rulebook's own parts make are the same few kinds on every show, so where each stands on the
// ladder (rulebook-scores.js LADDER) is said here once, and an AI prices only what it adds. Asked twice, ChatGPT gave the same built moment 1 point and then 3.
//
//   standsOn(m, blocks)     -> { rung, rarity } for a built moment; null for one added by hand, and for an amount (each point at a challenge), whose number needs the show's scale
//   alwaysBrings(blocks)    -> what never comes without what: a Map of moment id -> the ids that always come with it, for the same person in the same episode
//   rarityCounted(counts, id) -> how rare the results say it is, or null where there aren't enough of them (COUNTED)
//
// The rarity here is how often that kind comes up on a show nobody has counted yet: results on record say it better (rarityCounted).
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { hasGroupWin, winsOf } = require('./rulebook-schema.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const at = (rung, rarity = 'mostEpisodes') => ({ rung, rarity });

/** A show with a secret role: everyone plays its contests together, and voting is a hunt. */
const hunts = (blocks) => list(blocks.twists).some((t) => t && t.type === 'secretRole' && list(t.roles).length >= 2);

/**
 * The contest a week is about: the one somebody wins safety at, else the first everybody's in, every episode, that has a winner (a race's order counts where nothing else
 * does). Null where there's none, and where they play it together against nobody (hunts).
 */
function mainContest(blocks) {
  const segs = list(blocks.segments).filter((s) => s && ['result', 'judges', 'headToHead'].includes(s.decidedBy));
  const safety = segs.find((s) => s.onTheLine === 'safety' && winsOf(s) && s.takesPart !== 'groups');
  if (safety) return safety;
  if (hunts(blocks)) return null;
  const all = segs.filter((s) => s.takesPart === 'everyone' && s.often !== 'someEpisodes' && s.phase !== 'finale' && s.decidedBy !== 'headToHead');
  return all.find(winsOf) || all.find((s) => s.decides === 'fullOrder') || null;
}

/** The contest every episode has, whoever plays it: the main one, else the first with a winner that nobody goes home by, a team's only one included. Null where it's a hunt. */
const weeksOwn = (blocks) =>
  mainContest(blocks) || (hunts(blocks) ? null : list(blocks.segments).find((s) => s && winsOf(s) && s.decidedBy !== 'headToHead' && s.onTheLine !== 'goingHome' && s.often === 'everyEpisode' && s.phase !== 'finale') || null);

/** One moment for a group's win and for somebody's own, later in the season: whoever's in the group has it. */
const together = (seg, blocks) => hasGroupWin(seg, blocks) && seg.groupWin === 'won';

const SEGMENT = {
  GroupWon: at('edge'), Second: at('edge'), Third: at('along'), Best: at('edge'), Worst: at('slip'), Last: at('lost'), Lost: at('lost'),
  ZeroVotes: at('edge'), SurvivedVotes: at('edge'), VotedWithMajority: at('along'), VotedAgainstMajority: at('slip'),
  TargetedSurvived: at('earned', 'someEpisodes'), Bottom: at('slip'), Replacement: at('slip'), PickedFirst: at('earned'), NotPicked: at('slip'),
  EarnedAdvantage: at('earned', 'someEpisodes'), SharedReward: at('along'), AtRisk: at('slip'),
};
const TWIST = {
  Recruited: at('earned', 'onceOrTwice'), TurnedDown: at('edge'), MadeFinale: at('edge'),
  Got: at('earned', 'someEpisodes'), Played: at('edge'), CancelledVotes: at('bigPlay', 'onceOrTwice'), SavedBy: at('earned', 'onceOrTwice'), SavedSomeone: at('earned', 'someEpisodes'),
  UsedAgainst: at('lost'), ExtraVote: at('edge'), SkippedTask: at('edge'), SavedByOther: at('edge'), PlayedOnSomeone: at('edge'), WentHomeHolding: at('lost'),
  // Going again is already what the way out says, and waiting somewhere for a way back isn't play.
  CameBack: at('earned', 'onceOrTwice'), WonWayBack: at('bigPlay', 'onceOrTwice'), SentHomeAgain: at('nothing'), OutForGood: at('nothing'), Arrived: at('nothing'),
  CameBackWithAdvantage: at('earned', 'someEpisodes'), LostSomething: at('lost'),
};

function standsOn(m, blocks) {
  if (!m || m.custom || m.place || !m.from) return null;
  if (m.ask && m.ask.type === 'number') return null;
  const seg = m.from.segment ? list(blocks.segments).find((s) => s.id === m.from.segment) : null;
  if (seg) {
    const suffix = m.id.slice(seg.id.length);
    if (suffix === 'Won') {
      if (seg.decidedBy === 'headToHead' && seg.onTheLine === 'goingHome') return at('wonAlone', seg.phase === 'finale' ? 'onceOrTwice' : 'mostEpisodes');
      // Only groups play it, and theirs is a moment of its own: this one's for the few it was really won by.
      if (seg.takesPart === 'groups' && hasGroupWin(seg, blocks) && seg.groupWin === 'own') return at('earned');
      // Won for points that score by themselves: a little on top.
      if (seg.onTheLine === 'points') return at('edge');
      // Won together, by a group or a team drawn for it: most of the field can have it, so it's under a win alone; the week's own contest is still worth earning.
      if (seg.takesPart === 'drawn' || together(seg, blocks)) return at(seg.onTheLine === 'safety' || weeksOwn(blocks) === seg ? 'earned' : 'edge');
      if (seg.onTheLine === 'safety' || mainContest(blocks) === seg) return at('wonAlone');
      return at(seg.takesPart === 'everyone' && hunts(blocks) ? 'edge' : 'earned');
    }
    if (suffix === 'First') return at(mainContest(blocks) === seg ? 'wonAlone' : 'earned');
    // Kept in by viewers or judges after being in the bottom: still a bad night. Taken off the block by a pick is a real save.
    if (suffix === 'Saved') return at(seg.decidedBy === 'pick' ? 'edge' : 'nothing');
    // An older rulebook's pick that sends somebody home and doesn't say whether picked is safe or gone: whoever read about it has to.
    if (/Picked/.test(suffix) && seg.decidedBy === 'pick' && seg.onTheLine === 'goingHome' && !seg.picked) return null;
    if (suffix === 'Picked') return at(seg.onTheLine === 'atRisk' ? 'slip' : 'along');
    // Where votes are a hunt for somebody hidden, being right alone never costs.
    if (suffix === 'VotedAgainstMajority' && hunts(blocks)) return at('nothing');
    return SEGMENT[suffix] || null;
  }
  const twist = m.from.twist ? list(blocks.twists).find((t) => t.id === m.from.twist) : null;
  if (twist) {
    const suffix = m.id.slice(twist.id.length);
    if (/^CaughtAt/.test(suffix)) return at('bigPlay', 'someEpisodes');
    if (/^FooledAt/.test(suffix)) return at('edge');
    if (/^WrongAt/.test(suffix)) return at('slip');
    if (/^TurnedAt/.test(suffix)) return at('nothing');
    if (suffix === 'Went') return at(m.exile ? 'nothing' : 'along');
    return TWIST[suffix] || null;
  }
  const way = m.from.wayOut ? list(blocks.waysOut).find((w) => w.id === m.from.wayOut) : null;
  if (way) {
    if (way.means === 'winner') return at('wonSeason', 'onceOrTwice');
    if (way.means === 'finalist') return at('bigPlay', 'onceOrTwice');
    if (way.means === 'ending') return at('nothing');
    if (way.means === 'outForOne' || way.cause === undefined || way.cause === 'story' || typeof way.cause === 'object') return at('out');
    if (way.cause === 'medical') return at('nothing');
    // Let go by whoever runs the place is how people leave a show nobody wins; on a competition it's for something they did.
    if (way.cause === 'removed' && blocks.kind === 'series') return at('out');
    // An answer's nearest cause for being beaten at something that has no part of its own here ("Lost the Death Match"): beaten is beaten.
    if (way.cause === 'removed' && /\b(lost|loses|eliminated|beaten|defeated|cut)\b/i.test(way.name || '')) return at('out');
    return at('ownFault');
  }
  if (m.id === 'finaleJuryVote') return at('along');
  if (m.id === 'finaleNoJuryVotes') return at('lost');
  return null;
}

/**
 * What a moment brings with it for the same person in the same episode, from the rulebook's structure: the two together are worth the bigger one's rung (rulebook-scores.js
 * reviewScores takes what comes along off it). Only what can't happen otherwise: voting out somebody hidden and voting with the majority are two facts, and both pay.
 *   - the winner is a finalist too (winnerToo), and so is whoever wins the head-to-head that decides the finalists;
 *   - winning safety is no votes against you at the vote it protects at;
 *   - winning what best and worst are judged on is being among the best; winning an advantage is earning it; the first picked was picked;
 *   - whatever a played advantage did, it was played: cancelled votes, saved or hit somebody, cast its extra vote, skipped its task. One that only does the last two can't be
 *     played without it, so there the deed keeps the points and playing it says nothing more;
 *   - saved from a secret group's choice is having been its target; winning a way back is being back; coming back from a trip with something is having gone.
 */
function alwaysBrings(blocks) {
  const b = blocks && typeof blocks === 'object' ? blocks : {};
  const out = new Map();
  const add = (from, to) => {
    if (from === to) return;
    if (!out.has(from)) out.set(from, new Set());
    out.get(from).add(to);
  };
  const segs = list(b.segments);
  const ways = list(b.waysOut);
  const finalists = ways.filter((w) => w.means === 'finalist' && w.winnerToo === true);
  for (const w of ways) if (w.means === 'winner') for (const f of finalists) add(w.id, f.id);
  const votes = segs.filter((v) => v.decidedBy === 'vote' && v.voters === 'cast' && v.onTheLine === 'goingHome');
  const secret = segs.filter((v) => v.decidedBy === 'vote' && v.voters === 'secretGroup');
  for (const s of segs) {
    // (Not one a group can win: a group that's safe is never at the vote, so nothing comes along with it.)
    if (winsOf(s) && s.onTheLine === 'safety' && !together(s, b)) for (const v of votes) if (!v.skippedBy || v.skippedBy === s.id) add(`${s.id}Won`, `${v.id}ZeroVotes`);
    if (winsOf(s) && s.decides === 'bestAndWorst') add(`${s.id}Won`, `${s.id}Best`);
    if (winsOf(s) && s.onTheLine === 'advantage') add(`${s.id}Won`, `${s.id}EarnedAdvantage`);
    if (winsOf(s) && s.decidedBy === 'headToHead' && s.onTheLine === 'goingHome' && s.often === 'onePhase' && s.phase === 'finale') for (const f of finalists) add(`${s.id}Won`, f.id);
    if (s.decidedBy === 'pick') add(`${s.id}PickedFirst`, `${s.id}Picked`);
  }
  for (const t of list(b.twists)) {
    if (!t) continue;
    if (t.type === 'advantage') {
      const does = list(t.does);
      for (const x of ['CancelledVotes', 'SavedSomeone', 'PlayedOnSomeone']) add(`${t.id}${x}`, `${t.id}Played`);
      for (const [what, x] of [['extraVote', 'ExtraVote'], ['skipsATask', 'SkippedTask']]) {
        if (does.length === 1 && does[0] === what) add(`${t.id}Played`, `${t.id}${x}`);
        else add(`${t.id}${x}`, `${t.id}Played`);
      }
      if (does.includes('keepsSafe')) for (const v of secret) add(`${t.id}SavedBy`, `${v.id}TargetedSurvived`);
    }
    if (t.type === 'comeback' && t.who === 'peopleWhoLeft') add(`${t.id}WonWayBack`, `${t.id}CameBack`);
    if (t.type === 'sideTrip') add(`${t.id}CameBackWithAdvantage`, `${t.id}Went`);
  }
  return out;
}

/**
 * How many episodes' results it takes before a count says more than a guess, and what a share of them means. Eight: in fewer, once and "a few times a season" can't be told
 * apart (once in six is as many as two in twelve). In half of them or more, it's most episodes; in more than one of every six (three or more of a twelve-episode season), a few times a season;
 * else once or twice. One that hasn't happened isn't counted: it can't be told from one nobody looked for.
 */
const COUNTED = { episodes: 8, most: 1 / 2, some: 1 / 6 };
/** `counts`: { <moment id>: { episodes: it was looked for in, times: of those, the ones it happened in } } (db/rulebooks.js momentCounts). */
function rarityCounted(counts, id) {
  const c = counts && Object.prototype.hasOwnProperty.call(counts, id) ? counts[id] : null;
  if (!c || !(c.times > 0) || !(c.episodes >= COUNTED.episodes)) return null;
  const share = c.times / c.episodes;
  return share >= COUNTED.most ? 'mostEpisodes' : share > COUNTED.some ? 'someEpisodes' : 'onceOrTwice';
}

module.exports = { standsOn, alwaysBrings, rarityCounted, mainContest, COUNTED };
