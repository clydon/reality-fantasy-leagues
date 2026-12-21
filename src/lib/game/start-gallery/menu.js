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
 * show's first view is fourteen tiles in three groups, by how often each is played. A game is something with a season-long arc; a
 * tile that's another tile plus one setting is that setting (FOLDS).
 */
const TILE_GROUPS = [
  { id: 'team', name: 'Pick a team', tiles: ['fantasy', 'h2h', 'outlast', 'bestball', 'cap', 'hat'] },
  { id: 'each', name: 'Each episode', tiles: ['pool', 'sheet', 'confidence', 'bank', 'host'] },
  { id: 'other', name: 'Other ways to play', tiles: ['seasonpred', 'coop', 'traitors'] },
];
const TILES = TILE_GROUPS.flatMap((g) => g.tiles);

/** The 35 that became options (G3): each one's tile, and its name there. Its recipe is its own base's spec, unchanged, so typing it
 *  still makes it and a tap in its tile's Ways to play it makes the same game. */
const FOLDS = {
  auction: { into: 'fantasy', as: 'An auction draft' },
  guillotine: { into: 'fantasy', as: 'Knockouts' },
  keeper: { into: 'fantasy', as: 'Keepers' },
  teams: { into: 'fantasy', as: 'In teams' },
  race: { into: 'fantasy', as: 'Race to a target' },
  twovone: { into: 'fantasy', as: 'Two against one' },
  minis: { into: 'fantasy', as: 'A season of mini-games' },
  halves: { into: 'fantasy', as: 'Two halves' },
  redraft: { into: 'fantasy', as: 'A redraft on a shake-up' },
  twoshows: { into: 'fantasy', as: 'Then another show' },
  market: { into: 'cap', as: 'Buy and sell' },
  reverse: { into: 'outlast', as: 'Reverse' },
  spread: { into: 'outlast', as: 'One from each' },
  onemoment: { into: 'outlast', as: 'Only one moment scores' },
  bounty: { into: 'outlast', as: 'Bounties on the vote' },
  lives: { into: 'pool', as: 'Lives' },
  norepeat: { into: 'pool', as: 'Never the same one twice' },
  picks: { into: 'pool', as: 'Score their points' },
  objectives: { into: 'pool', as: "The week's goals" },
  h2hpicks: { into: 'pool', as: 'Head to head' },
  calls: { into: 'sheet', as: "The show's calls" },
  overunder: { into: 'sheet', as: 'Over or under' },
  majority: { into: 'sheet', as: 'Match the majority' },
  solo: { into: 'sheet', as: 'Just me' },
  beatbot: { into: 'sheet', as: 'Beat the bot' },
  bootorder: { into: 'seasonpred', as: 'The order they go' },
  most: { into: 'seasonpred', as: 'Who does it most' },
  pairs: { into: 'seasonpred', as: 'Who outlasts whom' },
  split: { into: 'seasonpred', as: 'The final vote' },
  seal: { into: 'seasonpred', as: 'Worth more early' },
  callearly: { into: 'seasonpred', as: 'Call the finale early' },
  props: { into: 'bank', as: 'A new sheet each week' },
  parlay: { into: 'bank', as: 'Parlay' },
  pot: { into: 'bank', as: 'Split the pot' },
  double: { into: 'bank', as: 'Double or nothing' },
  jackpot: { into: 'bank', as: 'Jackpot' },
};

/** Where the rest went (G5): played in the moment (the watch along), a ritual for the night (Tonight), or dropped. None is a tile or
 *  an option; games already made of them keep working, since a game's pages read its spec, never the gallery. */
const MOVED = { bingo: 'watch', livecalls: 'watch', quote: 'watch', trivia: 'tonight', bingotrivia: 'dropped', twist: 'dropped', vsbot: 'dropped' };

/** A show's groups with the tiles that play here (a group with none is left out). `ok(id)` is the tile's verdict: shown. */
function tileGroups({ bases, state }) {
  const byId = new Map(bases.map((b) => [b.id, b]));
  return TILE_GROUPS.map((g) => ({ id: g.id, name: g.name, bases: g.tiles.map((id) => byId.get(id)).filter((b) => b && ['plays', 'small', 'needs'].includes(state(b.id))) })).filter((g) => g.bases.length);
}

/** A tile's options (G3), in FOLDS' order: the ones that play here, each with its name in the tile. */
function foldsOf(tileId, { bases, state }) {
  const byId = new Map(bases.map((b) => [b.id, b]));
  return Object.entries(FOLDS)
    .filter(([id, f]) => f.into === tileId && byId.has(id) && state(id) === 'plays')
    .map(([id, f]) => ({ base: byId.get(id), as: f.as }));
}

/** The tile a game is shown under: its own id for a tile, its tile's for an option; null for one that moved out. */
const tileOf = (id) => (TILES.includes(id) ? id : FOLDS[id] ? FOLDS[id].into : null);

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

module.exports = { SHOW_CHIPS, SPORT_CHIPS, NOW, TILE_GROUPS, TILES, FOLDS, MOVED, tileGroups, foldsOf, tileOf, chipBases, chipsFor, everyKind, everyCount };
