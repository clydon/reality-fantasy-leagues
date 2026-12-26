// Lane 7 (2026-12-21): the kept tiles of Start a game (src/lib/game/start-gallery/menu.js TILE_GROUPS, the gallery pass)
// and the catalog's modules each draws, so the open cells of the grid can be listed tile by tile
// (`node scripts/game-types-grid.js open` writes docs/design-round/l7-open-cells.md).
//   modules   what every game of the tile draws (its base's spec: bases.json)
//   options   a folded option (menu.js FOLDS) and the modules it adds, only where it shows differently from its tile; an option
//             that only changes a number or a rule's words adds none
// Life cards (before-start, draft-card, finale-card, end-card, archived) belong to every tile; draft-card only where the tile drafts.
// Order is the seed's: the most played first. Shows only: a sport's cells are the sports lane's.

const LIFE = ['before-start', 'finale-card', 'end-card', 'archived'];

const TILES = [
  { id: 'fantasy', name: 'Fantasy league', witness: 'W1', drafts: true,
    modules: ['lineup', 'points-race', 'bench-left', 'point-why', 'player-scoring', 'ownership', 'claims', 'draft-board'],
    options: { auction: ['budget'], guillotine: ['cut-line', 'still-in'], teams: ['teams'], race: ['race'], minis: ['stages'], halves: ['stages'], redraft: ['stages'], keeper: [], twovone: [], twoshows: [] } },
  { id: 'pool', name: 'Survival pool', witness: 'W2',
    modules: ['pool-pick', 'streak', 'used'],
    options: { lives: ['still-in', 'extras'], norepeat: [], picks: ['fresh-picks', 'points-race'], objectives: ['objectives', 'weeks-won'], h2hpicks: ['head-to-head'] } },
  { id: 'sheet', name: 'Prediction sheet', witness: 'W8',
    modules: ['answers', 'points-race'],
    options: { calls: ['live-calls'], overunder: ['live-line'], majority: ['payoff'], solo: [], beatbot: [] } },
  { id: 'outlast', name: 'Outlast', witness: 'W3', drafts: true,
    modules: ['team-roster', 'points-race', 'point-why', 'draft-board'],
    options: { reverse: [], spread: ['group-slots'], onemoment: [], bounty: ['events'] } },
  { id: 'h2h', name: 'Head-to-head league', witness: 'W4', drafts: true,
    modules: ['head-to-head', 'lineup', 'bench-left', 'cut-line', 'point-why', 'draft-board'],
    options: {} },
  { id: 'draft', name: 'Fantasy draft', drafts: true,
    modules: ['best-ball', 'points-race', 'point-why', 'draft-board'],
    options: {} },
  { id: 'bestball', name: 'Best ball', witness: 'W5', drafts: true,
    modules: ['best-ball', 'points-race', 'point-why', 'draft-board'],
    options: {} },
  { id: 'confidence', name: 'Confidence picks', witness: 'W13',
    modules: ['stakes', 'answers', 'points-race'],
    options: {} },
  { id: 'bank', name: 'Betting pool', witness: 'W12',
    modules: ['bank', 'answers', 'points-race'],
    options: { props: [], parlay: ['payoff'], pot: ['payoff'], double: ['payoff'], jackpot: ['payoff'] } },
  { id: 'cap', name: 'Salary cap', drafts: true,
    modules: ['budget', 'lineup', 'points-race', 'ownership', 'draft-board'],
    options: { market: ['worth'] } },
  { id: 'hat', name: 'Out of a hat', drafts: true,
    modules: ['team-roster', 'points-race', 'draft-board'],
    options: {} },
  { id: 'host', name: 'Rotating host',
    modules: ['answers', 'points-race'],
    options: {} },
  { id: 'seasonpred', name: 'Season predictions', witness: 'W9',
    modules: ['season-calls', 'points-race'],
    options: { bootorder: ['live-line'], most: [], pairs: [], split: [], seal: [], callearly: [] } },
  { id: 'coop', name: 'Together vs the show', witness: 'W16',
    modules: ['co-op'],
    options: {} },
  { id: 'traitors', name: 'Secret Traitors', witness: 'W14b', drafts: true,
    modules: ['events', 'team-roster', 'points-race', 'draft-board'],
    options: {} },
];

// The seed's order of the views: the thin ones first.
const VIEW_ORDER = ['bell', 'reveal', 'home', 'wa', 'door', 'games', 'tonight', 'page'];

module.exports = { TILES, LIFE, VIEW_ORDER };
