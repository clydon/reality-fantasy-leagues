// Start a game's first screen, the sheet (docs/PLAN-create-a-game.md step B1; decisions 1, 2, 16 and 17): which games each chip
// holds, worked out from the catalog's categories and each game's verdict on this season, never a list kept by hand for one show.
// The screen (src/new/couch/gallery-bold/menu.tsx) draws them as squares with Your own last; Every kind of game shows the catalog
// by its own categories. CommonJS and pure, like the rest of the catalog; tests/create-menu.test.js.
'use strict';

/**
 * A show's chips (round 24, the user's "take your recs"): For now, then the categories people reach for most, each one or two of the
 * catalog's (CATS), then Saved. Head to head, Just you and Big season games stay one tap down in Every kind of game.
 */
const SHOW_CHIPS = [
  { id: 'now', name: 'For now' },
  { id: 'fantasy', name: 'Fantasy', cats: ['fantasy'] },
  { id: 'picks', name: 'Picks', cats: ['pools'] },
  { id: 'questions', name: 'Questions', cats: ['predict'] },
  { id: 'bets', name: 'Bets', cats: ['bets'] },
  { id: 'party', name: 'Bingo & party', cats: ['quiz', 'party'] },
  { id: 'saved', name: 'Saved' },
];

/**
 * For now: one game from each of these, in order, the category's own leads first (a story show's when it has them). The over/under
 * is a question game's quickest, so it leads Questions; a second question game follows it. At most five, and Your own makes six
 * (PFD's R5 in round 24: For now at most six).
 */
const NOW = [
  { cats: ['fantasy'] },
  { cats: ['pools'] },
  { cats: ['predict'], first: ['overunder'] },
  { cats: ['predict'] },
  { cats: ['quiz', 'party'] },
  { cats: ['bets'] },
];
const NOW_MAX = 5;

/**
 * The gallery pass (the user took every verdict, 2026-12-20: "take them all"; docs/design-round/gallery-pass-shape.md G1): a
 * show's first view is fifteen tiles in three groups, by how often each is played. A game is something with a season-long arc; a
 * tile that's another tile plus one setting is that setting (FOLDS).
 */
const TILE_GROUPS = [
  { id: 'team', name: 'Pick a team', tiles: ['fantasy', 'h2h', 'outlast', 'draft', 'bestball', 'cap', 'hat'] },
  { id: 'each', name: 'Each episode', tiles: ['pool', 'sheet', 'confidence', 'bank', 'host'] },
  { id: 'other', name: 'Other ways to play', tiles: ['seasonpred', 'coop', 'traitors'] },
];
const TILES = TILE_GROUPS.flatMap((g) => g.tiles);

/** The 35 that became options (G3): each one's tile, and its name there. Its recipe is its own base's spec, unchanged, so typing it
 *  still makes it and a tap in its tile's Ways to play it makes the same game. */
// One name end to end (the step's check, the main session's note 1): an option's name is the game's name once it's chosen, so each
// reads as a game's name too ("Knockouts", "No repeats"), never only as a setting ("Never the same one twice").
const FOLDS = {
  auction: { into: 'fantasy', as: 'An auction draft' },
  guillotine: { into: 'fantasy', as: 'Knockouts' },
  keeper: { into: 'fantasy', as: 'Keepers' },
  teams: { into: 'fantasy', as: 'Team battle' },
  race: { into: 'fantasy', as: 'Race to 50' },
  twovone: { into: 'fantasy', as: 'Two against one' },
  minis: { into: 'fantasy', as: 'A season of mini-games' },
  halves: { into: 'fantasy', as: 'Two halves' },
  redraft: { into: 'fantasy', as: 'Redraft' },
  twoshows: { into: 'fantasy', as: 'Two shows' },
  market: { into: 'cap', as: 'Buy and sell' },
  reverse: { into: 'outlast', as: 'Reverse draft' },
  spread: { into: 'outlast', as: 'One from each' },
  onemoment: { into: 'outlast', as: 'One thing only' },
  bounty: { into: 'outlast', as: 'Bounties' },
  lives: { into: 'pool', as: 'Last one standing' },
  norepeat: { into: 'pool', as: 'No repeats' },
  picks: { into: 'pool', as: 'Picks for points' },
  objectives: { into: 'pool', as: 'Weekly goals' },
  h2hpicks: { into: 'pool', as: 'Pick duel' },
  few: { into: 'draft', as: 'Pick a few' },
  out: { into: 'sheet', as: "Who's going home" },
  calls: { into: 'sheet', as: "The show's calls" },
  overunder: { into: 'sheet', as: 'Over or under' },
  majority: { into: 'sheet', as: 'Read each other' },
  solo: { into: 'sheet', as: 'Solo predictions' },
  beatbot: { into: 'sheet', as: 'Beat the bot' },
  bootorder: { into: 'seasonpred', as: 'The order they go' },
  most: { into: 'seasonpred', as: 'Who does it most' },
  pairs: { into: 'seasonpred', as: 'Who outlasts whom' },
  split: { into: 'seasonpred', as: 'The final vote' },
  seal: { into: 'seasonpred', as: 'Seal your winner' },
  callearly: { into: 'seasonpred', as: 'Call it early' },
  props: { into: 'bank', as: 'Weekly bets' },
  parlay: { into: 'bank', as: 'Parlay' },
  pot: { into: 'bank', as: 'Split the pot' },
  double: { into: 'bank', as: 'Double or nothing' },
  jackpot: { into: 'bank', as: 'Jackpot' },
};

/** Where the rest went (G5): played in the moment (the watch along), a ritual for the night (Tonight), or dropped. None is a tile or
 *  an option; games already made of them keep working, since a game's pages read its spec, never the gallery. */
const MOVED = { bingo: 'watch', livecalls: 'watch', quote: 'watch', trivia: 'tonight', bingotrivia: 'dropped', twist: 'dropped', vsbot: 'dropped' };

/** A tile's own game where this season can show it (it plays, or says what it needs), else null. */
function tileBase(tileId, { bases, state }) {
  return (['plays', 'small', 'needs'].includes(state(tileId)) && bases.find((b) => b.id === tileId)) || null;
}

/** A show's groups with the tiles that play here (a group with none is left out). A tile that's off but folds options that play shows
 *  the first of them in its place: a series or a talk show has no Prediction sheet (nobody goes home), and its Over or under and the
 *  show's calls would only be found by name. */
function tileGroups(o) {
  return TILE_GROUPS.map((g) => ({ id: g.id, name: g.name, bases: g.tiles.map((id) => tileBase(id, o) || (foldsOf(id, o)[0] || {}).base).filter(Boolean) })).filter((g) => g.bases.length);
}

/** A tile's options (G3), in FOLDS' order: the ones that play here, each with its name in the tile. */
function foldsOf(tileId, { bases, state }) {
  const byId = new Map(bases.map((b) => [b.id, b]));
  return Object.entries(FOLDS)
    .filter(([id, f]) => f.into === tileId && byId.has(id) && state(id) === 'plays')
    .map(([id, f]) => ({ base: byId.get(id), as: f.as }));
}

/** The tile a game is shown under: its own id for a tile, its tile's for an option; null for one that moved out. */
/** The name a game made from an option carries: the option's own, less a leading "A"/"An" ("An auction draft" is "Auction draft");
 *  null for a base that isn't an option. */
const wayName = (id) => {
  const as = FOLDS[id] && FOLDS[id].as;
  if (!as) return null;
  const bare = as.replace(/^(A|An) /, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
};

/** Each tile's one plain line on the first view (the main session's note 2): what you do, whole on one line at 390, so the tiles
 *  tell apart at a glance; the counts and the questions wait in the tile's own screen. */
const TILE_LINES = {
  fantasy: 'Set a lineup each week',
  h2h: 'Vs a friend each week',
  outlast: 'See who lasts',
  draft: '3 people each',
  bestball: 'No lineup to set',
  cap: 'A team on a budget',
  hat: 'Dealt at random',
  pool: 'Pick 1 who stays',
  sheet: 'A few guesses a week',
  confidence: 'Rank who goes home',
  bank: 'Bet on your guesses',
  host: 'You ask',
  seasonpred: 'Guess who wins it all',
  coop: 'All of you vs the show',
  traitors: '2 of you are traitors',
};

const tileOf = (id) => (TILES.includes(id) ? id : FOLDS[id] ? FOLDS[id].into : null);

/**
 * Every kind there is, each in one group, once, by what a person would say they want to do (docs/design-round/start-range-shape.md; the
 * user, 2026-12-23: "the user doesn't have a glance of what's possible"). In each, the ones to reach for first lead; a group's number
 * counts every kind of it that plays here, a tile's folded ways (FOLDS) among them.
 */
const KIND_GROUPS = [
  { id: 'team', name: 'Pick a team', kinds: ['outlast', 'fantasy', 'draft', 'few', 'cap', 'bestball', 'hat', 'auction', 'market', 'race', 'spread', 'reverse', 'bounty', 'onemoment', 'keeper'] },
  { id: 'each', name: 'Each episode', kinds: ['pool', 'sheet', 'out', 'picks', 'lives', 'confidence', 'overunder', 'majority', 'norepeat', 'objectives', 'calls', 'beatbot', 'solo', 'host'] },
  { id: 'bets', name: 'Bets', kinds: ['bank', 'double', 'pot', 'jackpot', 'props', 'parlay'] },
  { id: 'season', name: 'Guess the season', kinds: ['seasonpred', 'most', 'bootorder', 'pairs', 'seal', 'split', 'callearly'] },
  { id: 'twist', name: 'With a twist', kinds: ['h2h', 'guillotine', 'traitors', 'coop', 'teams', 'h2hpicks', 'twovone', 'minis', 'halves', 'redraft', 'twoshows'] },
];

/** The groups with the kinds that can be started here (they play, or play with computer players to make up the count). */
function kindGroups({ bases, state }) {
  const byId = new Map(bases.map((b) => [b.id, b]));
  return KIND_GROUPS.map((g) => ({ id: g.id, name: g.name, bases: g.kinds.filter((id) => byId.has(id) && ['plays', 'small'].includes(state(id))).map((id) => byId.get(id)) })).filter((g) => g.bases.length);
}

/** A kind's one plain line wherever it's drawn small: whole on one line under its picture. */
const KIND_LINES = {
  outlast: 'See who lasts',
  few: 'Fantasy points',
  draft: '3 people each',
  fantasy: 'Set a lineup',
  cap: 'Stay on a budget',
  bestball: 'No lineup to set',
  hat: 'Dealt at random',
  auction: 'Bid for people',
  market: 'Trade people',
  race: 'First to 50 wins',
  spread: 'One a side',
  reverse: 'First out scores',
  bounty: 'Vote theirs out',
  onemoment: 'One thing scores',
  keeper: 'Keep your people',
  pool: 'Pick 1 who stays',
  sheet: 'A few questions',
  out: 'Pick one',
  picks: 'Get their points',
  lives: 'Two misses: out',
  confidence: 'Rank who goes',
  overunder: 'Higher or lower?',
  majority: 'Match the others',
  norepeat: 'Never one twice',
  objectives: 'Hit the goals',
  calls: 'You all decide',
  beatbot: 'Outguess it',
  solo: 'Just you',
  host: 'You ask',
  bank: 'Bet on guesses',
  double: 'Risk your points',
  pot: 'Right ones share',
  jackpot: 'It keeps growing',
  props: 'New bets often',
  parlay: 'Both right: ×3',
  seasonpred: 'Who wins it all?',
  most: 'Name one person',
  bootorder: 'Who goes when',
  pairs: 'Who outlasts?',
  seal: 'Sooner pays more',
  split: 'How many votes?',
  callearly: 'Before the end',
  h2h: 'You vs a friend',
  guillotine: 'Lowest is out',
  traitors: 'Two have secrets',
  coop: 'All vs the show',
  teams: 'Split into sides',
  h2hpicks: 'Pick vs pick',
  twovone: 'Two against one',
  minis: 'A new game often',
  halves: 'New team halfway',
  redraft: 'Pick again later',
  twoshows: 'Both count',
};

/** A sport's chips, by how long a game runs (its `len` in sports.json): one game, this week, or the season. */
const SPORT_CHIPS = [
  { id: 'game', name: 'This game', lens: ['1 game', 'Their games', '1 event', '1 tournament'] },
  // B5 (e-week): a week's pick'em and confidence pool are this week's too, opened on one week (the Games tab's tiles do the same).
  { id: 'week', name: 'This week', lens: ['This week'], also: ['sp-pickem', 'sp-confidence'] },
  { id: 'season', name: 'The season', lens: ['Season', 'Playoffs'] },
  { id: 'saved', name: 'Saved' },
];

const inCats = (b, cats) => cats.includes(b.cat) || cats.includes(b.also) || (b.shelves || []).some((s) => cats.includes(s));

/** The category's leads, then the rest in the catalog's order. */
function ordered(bases, catsById, cats, story) {
  const leads = [];
  for (const id of cats) {
    const c = catsById.get(id);
    const ls = (story && c && c.storyLeads) || (c && c.leads) || [];
    for (const l of ls) if (!leads.includes(l)) leads.push(l);
  }
  const mine = bases.filter((b) => inCats(b, cats));
  const lead = leads.map((id) => mine.find((b) => b.id === id)).filter(Boolean);
  return [...lead, ...mine.filter((b) => !lead.includes(b))];
}

/**
 * The games a chip holds on this season: the ones that play here, in order (leads first). `state(id)` is the game's verdict here
 * ('plays', 'needs', 'coming', 'off'); `story` is a show with no one leaving (a series or a talk show), which leads with its own.
 * A sport's chips take `sport: true` and go by length.
 */
function chipBases(chipId, { bases, cats, state, story = false, sport = false }) {
  const plays = bases.filter((b) => state(b.id) === 'plays');
  if (sport) {
    const chip = SPORT_CHIPS.find((c) => c.id === chipId);
    return chip && chip.lens ? plays.filter((b) => chip.lens.includes(b.len) || (chip.also || []).includes(b.id)) : [];
  }
  const catsById = new Map(cats.map((c) => [c.id, c]));
  if (chipId === 'now') {
    const out = [];
    for (const n of NOW) {
      if (out.length >= NOW_MAX) break;
      const pool = [...(n.first || []).map((id) => plays.find((b) => b.id === id)).filter(Boolean), ...ordered(plays, catsById, n.cats, story)];
      const next = pool.find((b) => !out.includes(b));
      if (next) out.push(next);
    }
    return out;
  }
  const chip = SHOW_CHIPS.find((c) => c.id === chipId);
  return chip && chip.cats ? ordered(plays, catsById, chip.cats, story) : [];
}

/** The chips with a count of what plays in each (For now and Saved carry none here: Saved's is the screen's to count); a category
 *  with nothing that plays on this season is left out. */
function chipsFor({ bases, cats, state, story = false, sport = false }) {
  return (sport ? SPORT_CHIPS : SHOW_CHIPS)
    .map((c) => ({ id: c.id, name: c.name, n: c.id === 'now' || c.id === 'saved' ? null : chipBases(c.id, { bases, cats, state, story, sport }).length }))
    .filter((c) => c.n === null || c.n > 0);
}

/**
 * Every kind of game: the catalog's categories (not Community), each with the games shown on this season (the ones that play, then
 * the ones that need something, then the coming ones: dashed with why), and the number shown. Same-named games (a show's Bingo
 * under Bingo & trivia and Party games) are the same game: each category lists it once.
 */
function everyKind({ bases, cats, state, story = false }) {
  // A kind the couch is too small for (round e2r) shows, after what plays: never hidden for being out of reach.
  const rank = { plays: 0, small: 1, needs: 2, coming: 3 };
  const catsById = new Map(cats.map((c) => [c.id, c]));
  const shown = bases.filter((b) => state(b.id) in rank);
  return cats
    .filter((c) => c.id !== 'community')
    .map((c) => {
      const list = ordered(shown, catsById, [c.id], story).sort((a, b) => rank[state(a.id)] - rank[state(b.id)]);
      return { id: c.id, name: c.name, bases: list };
    })
    .filter((c) => c.bases.length);
}

/** How many kinds of game Every kind of game shows here (each once, wherever it's shelved). */
function everyCount({ bases, state }) {
  return bases.filter((b) => ['plays', 'small', 'needs', 'coming'].includes(state(b.id))).length;
}

module.exports = { KIND_GROUPS, KIND_LINES, kindGroups, SHOW_CHIPS, SPORT_CHIPS, NOW, TILE_GROUPS, TILES, TILE_LINES, FOLDS, MOVED, wayName, tileBase, tileGroups, foldsOf, tileOf, chipBases, chipsFor, everyKind, everyCount };
