// Start a game's wall (docs/design-round/game-board-shape.md; src/new/start/wall.tsx): which kinds stand on it for how long, in which group and in what order, the few words under each and how
// much of you it takes. A kind's name is the catalogue's own (bases.json, sports.json), here as everywhere. What can be started is the engine's word (each kind's `state` on this season for
// that long), never a list for one show. Pure, like the rest of the catalogue: tests/start-wall.test.js.
'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ../game-spec/schema.js */
const { KIND_GROUPS, KIND_LINES } = require('./menu.js');
const { NIGHT_ORDER } = require('./leads.js');
/* eslint-enable @typescript-eslint/no-require-imports */

/** What people reach for first; the rest follow by group. ("What happens next?" is any show's, and a story's first: STORY_ORDER.) */
const SEASON_ORDER = ['winners', 'films-hat', 'fantasy', 'outlast', 'draft', 'see', 'picks', 'sheet', 'few', 'bank', 'h2h', 'seasonpred', 'lives', 'bestball', 'coop', 'cap', 'guillotine', 'hat', 'auction', 'bounty', 'teams', 'race', 'confidence', 'majority'];

/** One night's: by what you'd say you want to do in it, the quickest first. A kind that's only itself over a few episodes (two misses, a new team halfway, first to 50) isn't here; its own
 *  page still takes it down to one. [how long it takes you before it starts, a line of its own where the season's wouldn't be so] */
const NIGHT = {
  quick: { winners: ['2 min', 'Who wins each award'], 'films-hat': ['10 sec', 'Nothing to pick'], see: ['1 min', 'Five guesses'], out: ['10 sec', 'Pick one'], sheet: ['1 min', 'About tonight'], sip: ['10 sec', 'See it, sip'], own: ['1 min', 'Ask anything'], overunder: ['10 sec', 'Higher or lower?'], pool: ['10 sec', 'Pick 1 who stays'], most: ['10 sec', 'Name one person'], confidence: ['1 min', 'Name five'], pot: ['10 sec', 'Right ones share'], calls: ['1 min', 'Who goes, who’s safe'], beatbot: ['10 sec', 'Outguess it'], solo: ['10 sec', 'Just you'], bingo: ['1 min', 'Tick what happens'] },
  team: { draft: ['5 min', '3 people each'], few: ['1 min', 'Fantasy points'], cap: ['1 min', '3 people for $100'], picks: ['10 sec', 'Get their points'], onemoment: ['1 min', 'One thing scores'], bestball: ['1 min', 'Your best 3 count'], objectives: ['1 min', 'Hit the goals'], reverse: ['1 min', 'First out scores'], auction: ['5 min', 'Bid for people'] },
  bets: { bank: ['2 min', 'Bet on guesses'], parlay: ['1 min', 'Both right: ×3'], props: ['2 min', 'A few bets'], double: ['10 sec', 'Risk your points'] },
  twist: { majority: ['1 min', 'Say what they’ll say'], coop: ['1 min', 'You vs the show'], host: ['3 min', 'You ask'], teams: ['5 min', 'Split into sides'], h2hpicks: ['10 sec', 'Pick vs pick'], bounty: ['5 min', 'Vote theirs out'] },
};
const NIGHT_GROUPS = [['quick', 'Quick'], ['team', 'Pick people'], ['bets', 'Bets'], ['twist', 'Twists']];
/** Room for a word or two more than under a small picture (menu.js KIND_LINES). */
const LINES = { calls: 'Who goes, who’s safe', split: 'How the jury votes', majority: 'Say what they’ll say', bank: 'Bet on anything', few: 'Fantasy points', own: 'Ask anything', cap: '3 people for $100' };
/** A story's: what somebody can say of an episode nobody's written up yet, then whatever goes by the things somebody's added to count on it. (Trivia is on Tonight for every other show; here it's a game too, with so
 *  much of the rest about who goes home or what they did.) */
const STORY_ORDER = ['see', 'majority', 'trivia', 'sip', 'own'];
const TRIVIA = 'A quiz on the last one';
/** Take a sip (src/lib/game/sip): the watch along's own, with no points and no engine to ask, so it's here on every show and sport, for one night (on a story, beside the season's too). `aka`: what somebody'd type for it. */
const SIP = { id: 'sip', name: 'Take a sip', line: 'See it, sip', often: '10 sec', need: null, bots: 0, n: null, aka: ['drinking game', 'drink', 'drinks', 'party game', 'bingo for drinks'] };
/** Where nobody's voted out, the ones whose line is about who is. (Who's still there after an episode is asked on those shows too, and fits: somebody's fired, somebody leaves.) */
const NOBODY_GOES = { calls: 'Two guesses' };

/** How much of you a kind takes, in a word: what decides it for somebody who forgets, and for somebody who can't get enough. `each`: how this one comes round (Weekly, Daily, Every ep). */
function oftenOf(effort, each) {
  const e = String(effort || '');
  if (/^nothing/i.test(e)) return 'Just watch';
  if (/just watch|^once|^pick once|^take squares|^1 guess, /i.test(e)) return 'Once';
  return each;
}
/** The game's own number, where its cover has one. */
const numberOf = (b) => {
  const s = (b && b.spec) || {};
  return (s.score && s.score.bank && s.score.bank.start) || (s.rank && s.rank.race && s.rank.race.to) || null;
};

/** In the order given; whatever isn't in it after, as it came. */
/** An apostrophe as it's set. */
const set = (s) => String(s).replace(/'/g, '’');
const inOrder = (kinds, order) => {
  const at = (k) => (order.includes(k.id) ? order.indexOf(k.id) : order.length);
  return kinds.map((k, i) => [k, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(([k]) => k);
};
/** The first one's the widest: never one the couch has going here already, while there's another. */
function led(kinds, playing) {
  const i = kinds.findIndex((k) => !playing.has(k.id));
  return i > 0 ? [kinds[i], ...kinds.slice(0, i), ...kinds.slice(i + 1)] : kinds;
}
const grouped = (groups, kinds) => ({ groups: groups.map(([id, name]) => ({ id, name, n: kinds.filter((k) => k.group === id).length })).filter((g) => g.n), kinds });

/**
 * A show's wall. `state(id)`: its verdict here for this long ({ state, need, bots }, start-gallery's galleryFor). `one`: just one episode. `each`: how a season's comes round.
 * A kind it doesn't lead with (its verdict's `gone`) is in `typed` instead, to be found by typing; one for the watch along's there alone (`along`: this is the watch along's). `story`: it's a story.
 * `leads`: what this show leads with for this long, and the order of the rest (leads.js): first, and larger (`lead`: who it's for), each place by the first that plays here. None said: one first, by how the
 * rest stand. `own`: your own question can be asked here. `sip`: there's a night of it to watch along. `playing`: the kinds the couch has going here already. `goes`: somebody's voted out on it.
 */
function showWall({ bases, state, leads = null, one = false, each = 'Weekly', own = false, playing = new Set(), goes = true, sip = false, story = false, along = false }) {
  const byId = new Map(bases.map((b) => [b.id, b]));
  const quiz = one ? 'quick' : 'each';
  const groups = (one ? Object.entries(NIGHT).map(([g, of]) => [g, Object.keys(of)]) : KIND_GROUPS.map((g) => [g.id, g.kinds])).map(([g, of]) => [g, story && g === quiz ? [...of, 'trivia'] : of]);
  const typed = [];
  const kinds = groups.flatMap(([group, ids]) =>
    ids.flatMap((id) => {
      const [b, v] = [byId.get(id), state(id)];
      if (!b || !v || !['plays', 'small'].includes(v.state)) return [];
      const night = one ? (NIGHT[group][id] ?? ['1 min', TRIVIA]) : null;
      const k = { id, group, name: set(b.name), line: (!goes && NOBODY_GOES[id]) || (night ? night[1] : set(LINES[id] || KIND_LINES[id] || (id === 'trivia' ? TRIVIA : b.plain))), often: night ? night[0] : oftenOf(b.effort, each), need: v.state === 'small' ? v.need : null, bots: (v.state === 'small' && v.bots) || 0, n: numberOf(b) };
      if (!v.gone || (along && v.gone === 'along')) return [k];
      if (v.gone === 'typed') typed.push({ ...k, typed: true });
      return [];
    })
  );
  if (sip && (one || story)) kinds.push({ ...SIP, group: quiz, ...(one ? {} : { often: 'Any night' }) });
  if (own) kinds.push({ id: 'own', group: one ? 'quick' : 'each', name: 'Your own', line: LINES.own, often: one ? '1 min' : each, need: null, bots: 0, n: null });
  const order = one ? NIGHT_ORDER : SEASON_ORDER;
  if (leads) {
    const on = new Map(kinds.map((k) => [k.id, k])), top = [];
    for (const place of leads.leads) {
      const here = place.filter((x) => on.has(x.id) && !top.some((t) => t.id === x.id));
      // (One that plays as it is before one bots would have to make up.)
      const x = here.find((y) => !on.get(y.id).need) ?? here[0];
      if (x) top.push({ ...on.get(x.id), lead: x.why });
    }
    const rest = kinds.filter((k) => !top.some((t) => t.id === k.id));
    const then = [...leads.order, ...(story ? STORY_ORDER : []), ...order];
    return { ...grouped(one ? NIGHT_GROUPS : KIND_GROUPS.map((g) => [g.id, g.name]), [...top.filter((k) => !playing.has(k.id)), ...top.filter((k) => playing.has(k.id)), ...inOrder(rest, then)]), typed };
  }
  const all = led(inOrder(kinds, story ? [...STORY_ORDER, ...order.filter((id) => !STORY_ORDER.includes(id))] : order), playing);
  return { ...grouped(one ? NIGHT_GROUPS : KIND_GROUPS.map((g) => [g.id, g.name]), all), typed };
}

// ---------- a sport's ----------

const SPORT_GROUPS = [['fantasy', 'Pick players'], ['pools', 'Picks'], ['predict', 'Guesses'], ['bets', 'Bets'], ['versus', 'Duels'], ['silly', 'For laughs']];
const SPORT_LINES = {
  'sp-league': 'Head to head', 'sp-points': 'Fantasy points', 'sp-bestball': 'No lineup to set', 'sp-cats': 'Win the most stats', 'sp-roto': 'Ranked in every stat', 'sp-guillotine': 'Lowest is out', 'sp-keeper': 'Keep your stars', 'sp-auction': 'Bid for players',
  'sp-week-draft': '3 players each', 'sp-game-draft': '3 players each', 'sp-playoff-draft': '8 for the playoffs', 'sp-pickem': 'Who wins each', 'sp-pickem-team': 'Pick a side', 'sp-confidence': 'Rank your picks', 'sp-h2h-pickem': 'Your picks vs theirs',
  'sp-pick-a-few': 'Fantasy points', 'sp-scorer-pool': 'Who’ll score?', 'sp-hr-pool': 'Pick 8 hitters', 'sp-props': 'Winner, star, total', 'sp-ou': 'More or fewer?', 'sp-totals': 'Every game’s total', 'sp-margin': 'Closest wins', 'sp-squares': 'Pure luck', 'sp-bank': 'Bet on anything',
  'sp-parlay': 'Both right: ×3', 'sp-bracket': 'Pick every round', 'sp-weeks': 'Best week wins', 'ev-season': 'Start some each time', 'ev-draft': 'A few each', 'ev-bestball': 'Your best 4 count', 'ev-winner': 'Name who wins', 'ev-pick-a-few': 'Pick 3', 'ev-top': 'Pick the top few', 'ev-bracket': 'Pick every match',
};
const SPORT_MINS = { 'sp-pickem-team': '10 sec', 'sp-game-draft': '5 min', 'sp-week-draft': '5 min', 'sp-ou': '10 sec', 'sp-margin': '10 sec', 'sp-bank': '2 min', 'sp-pickem': '2 min', 'sp-confidence': '3 min', 'sp-h2h-pickem': '2 min', 'sp-totals': '2 min', 'ev-draft': '5 min' };
const SPORT_ORDER = {
  game: ['sp-game-draft', 'mk-winner', 'sp-pickem-team', 'sp-pick-a-few', 'sip', 'mk-pool', 'sp-scorer-pool', 'sp-props', 'sp-squares', 'mk-total', 'sp-ou', 'sp-bank', 'sp-margin', 'sp-parlay', 'mk-most', 'mk-player', 'own'],
  week: ['sp-week-draft', 'sp-pickem', 'sp-confidence', 'sp-h2h-pickem', 'sp-totals'],
  season: ['sp-league', 'sp-points', 'sp-bestball', 'sp-guillotine', 'sp-cats', 'sp-roto', 'sp-auction', 'sp-pickem', 'mk-season', 'mk-meet', 'sp-confidence', 'sp-h2h-pickem', 'sp-totals', 'sp-weeks', 'sp-hr-pool', 'mk-wins'],
};
/** The lengths a kind of the catalogue's is (its `len`), by the wall's three. */
const SPORT_LENS = { game: ['1 game', 'Their games', '1 event', '1 tournament', '1 race', '1 card'], week: ['This week', 'This round'], season: ['Season', 'Playoffs'] };
/** A season's games that are as good over one week (each checked there by the engine: `week`). */
const WEEK_TOO = ['sp-pickem', 'sp-confidence', 'sp-h2h-pickem', 'sp-totals'];
/** A matchup's own (make-model.ts), and the catalogue's that ask the same. */
const SAME_ASK = { 'mk-winner': 'sp-pickem-team', 'mk-total': 'sp-ou', 'mk-pool': 'sp-scorer-pool' };

/**
 * A sport's wall for one of its three lengths. `state(id)`: its verdict on this page; `away(id)`: a kind made for one team's games, which opens on the matchup's. `week(id)`: it plays over one
 * week. `made`: the matchup's or the team's own kinds, `{ id, group, name, line }`, each in place of the catalogue's that asks the same. `theirs`: the page is one team's games, not a league's.
 */
function sportWall({ bases, state, away = () => false, week = () => true, len, daily = false, theirs = false, made = [], own = false, playing = new Set(), sip = false }) {
  const instead = new Set(made.map((m) => SAME_ASK[m.id]).filter(Boolean));
  const often = (b) => (len === 'season' ? oftenOf(b.effort, daily ? 'Daily' : 'Weekly') : SPORT_MINS[b.id] || '1 min');
  const lens = [...SPORT_LENS[len], ...(theirs && len === 'season' ? ['Their games'] : [])];
  const kinds = bases.flatMap((b) => {
    const v = state(b.id);
    if (instead.has(b.id) || !v) return [];
    if (!(lens.includes(b.len) || (len === 'week' && WEEK_TOO.includes(b.id) && week(b.id)))) return [];
    const there = len === 'game' && away(b.id);
    if (!there && !['plays', 'small'].includes(v.state)) return [];
    return [{ id: b.id, group: b.cat, name: set(b.name), line: set(SPORT_LINES[b.id] || b.plain), often: often(b), need: v.state === 'small' ? v.need : null, bots: (v.state === 'small' && v.bots) || 0, n: numberOf(b) }];
  });
  for (const m of made) kinds.push({ often: len === 'season' ? 'Once' : '10 sec', need: null, bots: 0, n: null, ...m });
  if (sip && len === 'game') kinds.push({ ...SIP, group: 'silly' });
  if (own) kinds.push({ id: 'own', group: 'predict', name: 'Your own', line: LINES.own, often: '1 min', need: null, bots: 0, n: null });
  return grouped(SPORT_GROUPS, led(inOrder(kinds, SPORT_ORDER[len]), playing));
}

/** Every kind in the order it stands, for who's drawn on it (src/new/covers/cast.ts): a few people on from the one before. */
const KIND_ORDER = [...new Set([...SEASON_ORDER, ...KIND_GROUPS.flatMap((g) => g.kinds), 'out', 'sip', 'own', ...SPORT_ORDER.season, ...SPORT_ORDER.week, ...SPORT_ORDER.game])];

const plain = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9$×]+/g, ' ').trim();
/**
 * What's typed at the foot, found on the wall, then among what the wall doesn't lead with (`typed`): by a kind's name first, then what it's called elsewhere, then what you do in it. Every word has to be there, a word being typed by its start.
 */
function findKinds(q, kinds, bases) {
  const words = plain(q).split(' ').filter((w) => w && !['a', 'an', 'the', 'game', 'games', 'of', 'and'].includes(w));
  if (!words.length) return kinds;
  const byId = new Map(bases.map((b) => [b.id, b]));
  const has = (text, w) => ` ${text}`.includes(` ${w}`);
  const out = [];
  kinds.forEach((k, i) => {
    const b = byId.get(k.id);
    const [name, aka, does] = [plain(k.name), plain(((b && b.aka) || k.aka || []).join(' ')), plain(`${k.line} ${(b && b.plain) || ''} ${(b && b.about) || ''}`)];
    let score = 0;
    for (const w of words) {
      const s = has(name, w) ? 9 : has(aka, w) ? 5 : has(plain(k.line), w) ? 3 : has(does, w) ? 1 : 0;
      if (!s) return;
      score += s;
    }
    out.push([k, score, i]);
  });
  return out.sort((a, b) => !!a[0].typed - !!b[0].typed || b[1] - a[1] || a[2] - b[2]).map(([k]) => k);
}

module.exports = { KIND_ORDER, NIGHT, SEASON_ORDER, SPORT_LINES, SPORT_ORDER, showWall, sportWall, findKinds, oftenOf };
