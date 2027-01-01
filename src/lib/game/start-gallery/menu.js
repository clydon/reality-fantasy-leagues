// Which kinds of game a show has at Start a game, each in one group by what a person would say they want to do, with the few words under it and the name it goes by. What can be played on a season
// is each kind's own verdict there (index.js galleryFor), never a list kept by hand for one show. The wall (wall.js; src/new/start) stands them in order. CommonJS and pure, like the rest of
// the catalogue; tests/create-menu.test.js.
'use strict';

/**
 * The gallery pass (the user took every verdict, 2026-12-20: "take them all"; docs/design-round/gallery-pass-shape.md G1): a
 * show's first view is its tiles in three groups, by how often each is played. A game is something with a season-long arc; a
 * tile that's another tile plus one setting is that setting (FOLDS).
 */
const TILE_GROUPS = [
  { id: 'team', name: 'Pick a team', tiles: ['fantasy', 'h2h', 'outlast', 'draft', 'cap', 'hat'] },
  { id: 'each', name: 'Each episode', tiles: ['winners', 'films-hat', 'see', 'picks', 'sheet', 'confidence', 'bank', 'host'] },
  { id: 'other', name: 'Other ways to play', tiles: ['seasonpred', 'coop'] },
];
const TILES = TILE_GROUPS.flatMap((g) => g.tiles);

/** The 35 that became options (G3): each one's tile, and its name there. Its recipe is its own base's spec, unchanged, so typing it
 *  still makes it and a tap in its tile's Ways to play it makes the same game. */
// One name end to end (the step's check, the main session's note 1): an option's name is the game's name once it's chosen, so each
// reads as a game's name too ("Guillotine", "No repeats"), never only as a setting ("Never the same one twice").
const FOLDS = {
  auction: { into: 'fantasy', as: 'An auction draft' },
  guillotine: { into: 'fantasy', as: 'Guillotine' },
  keeper: { into: 'fantasy', as: 'Keepers' },
  teams: { into: 'fantasy', as: 'Team battle' },
  race: { into: 'fantasy', as: 'Race to 100' },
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
  bestball: { into: 'fantasy', as: 'Best ball' },
  pool: { into: 'picks', as: 'Survival pool' },
  lives: { into: 'picks', as: 'Last one standing' },
  norepeat: { into: 'picks', as: 'No repeats' },
  objectives: { into: 'picks', as: 'Weekly goals' },
  h2hpicks: { into: 'picks', as: 'Pick duel' },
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
  pot: { into: 'bank', as: 'Elimination pool' },
  double: { into: 'bank', as: 'Double or nothing' },
  jackpot: { into: 'bank', as: 'Jackpot' },
};

/** Where the rest went (G5): played in the moment (the watch along), a ritual for the night (Tonight), or dropped. None is a tile or
 *  an option; games already made of them keep working, since a game's pages read its spec, never the gallery. */
const MOVED = { bingo: 'watch', livecalls: 'watch', quote: 'watch', trivia: 'tonight', bingotrivia: 'dropped', twist: 'dropped', vsbot: 'dropped', traitors: 'dropped' };

/** The name a game made from an option carries: the option's own, less a leading "A"/"An" ("An auction draft" is "Auction draft");
 *  null for a base that isn't an option. */
const wayName = (id) => {
  const as = FOLDS[id] && FOLDS[id].as;
  if (!as) return null;
  const bare = as.replace(/^(A|An) /, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
};

/** The kind a game's an option of, its own id where it's none; null for one that moved out. */
const tileOf = (id) => (TILES.includes(id) ? id : FOLDS[id] ? FOLDS[id].into : null);

/**
 * Every kind there is, each in one group, once, by what a person would say they want to do (docs/design-round/start-range-shape.md; the
 * user, 2026-12-23: "the user doesn't have a glance of what's possible"). In each, the ones to reach for first lead; a group's number
 * counts every kind of it that plays here, a tile's folded ways (FOLDS) among them.
 */
const KIND_GROUPS = [
  { id: 'team', name: 'Pick a team', kinds: ['outlast', 'fantasy', 'draft', 'few', 'cap', 'bestball', 'hat', 'auction', 'market', 'race', 'spread', 'reverse', 'bounty', 'onemoment', 'keeper'] },
  { id: 'each', name: 'Each episode', kinds: ['winners', 'films-hat', 'see', 'picks', 'sheet', 'out', 'pool', 'lives', 'confidence', 'overunder', 'majority', 'norepeat', 'objectives', 'calls', 'beatbot', 'solo', 'host'] },
  { id: 'bets', name: 'Bets', kinds: ['bank', 'double', 'pot', 'jackpot', 'props', 'parlay'] },
  { id: 'season', name: 'Guess the season', kinds: ['seasonpred', 'most', 'bootorder', 'pairs', 'seal', 'split', 'callearly'] },
  { id: 'twist', name: 'With a twist', kinds: ['h2h', 'guillotine', 'coop', 'teams', 'h2hpicks', 'twovone', 'minis', 'halves', 'redraft', 'twoshows'] },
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
  race: 'A race to 100',
  spread: 'One a side',
  reverse: 'First out scores',
  bounty: 'Vote theirs out',
  onemoment: 'One thing scores',
  keeper: 'Keep your people',
  pool: 'Pick 1 who stays',
  winners: 'Who wins each',
  'films-hat': 'Nothing to pick',
  see: 'Five guesses',
  sheet: 'A few questions',
  out: 'Pick one',
  picks: 'Get their points',
  lives: 'Two misses: out',
  confidence: 'Name five',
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
  coop: 'All vs the show',
  teams: 'Split into sides',
  h2hpicks: 'Pick vs pick',
  twovone: 'Two against one',
  minis: 'A new game often',
  halves: 'New team halfway',
  redraft: 'Pick again later',
  twoshows: 'Both count',
};

module.exports = { KIND_GROUPS, KIND_LINES, kindGroups, TILE_GROUPS, TILES, FOLDS, MOVED, wayName, tileOf };
