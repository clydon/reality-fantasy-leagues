// What the engine plays and no new game can have: what the app has no screen for yet (somebody could choose it in Start a game, and then nobody could press what comes
// next: BACKLOG 750 to 754, and 800, the screen each one wants), and what's been dropped (secret roles: BACKLOG 1165, the user, 2026-12-31; prices that move on people you already have: docs/design-round/salary-cap-spec.md, the user, 2027-01-01). So no new game is made with one, whichever way it was
// asked for: the gallery's check says why, its change or control isn't offered, and the bot's menu and manual leave it out. A game that
// already has one plays on as it did, and its own settings still show it. When a screen is built, its line here goes, and `kept` or
// `noScreen` where the choice is defined.
'use strict';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** A salary cap whose prices moved on what you already had (each at today's, or bought and sold like shares), as it's played now: what you paid is what they cost, the whole team counts and the
 *  most points wins. An auction keeps its bids and stops trading; a game nobody's priced in has no budget. */
function heldAtPaid(s) {
  const { trade: _trade, left: _left, gone: _gone, ceiling: _ceiling, ...budget } = s.get.budget;
  const rank = isObj(s.rank) && s.rank.by === 'worth' ? { rank: { ...s.rank, by: 'total' } } : {};
  if (s.get.order === 'auction') return { ...s, get: { ...s.get, budget: { ...budget, ...(_ceiling === undefined ? {} : { ceiling: _ceiling }) } }, ...rank };
  if (isObj(s.score) && s.score.by !== undefined && s.score.by !== 'moments') return { ...s, get: less(s.get, 'budget'), ...rank };
  const get = Object.fromEntries(Object.entries(s.get).filter(([k]) => !['keep', 'across', 'needs', 'groups', 'ir'].includes(k)));
  const each = Math.min(5, Math.max(2, Number.isInteger(s.get.each) ? s.get.each : 3));
  const extras = isObj(s.extras) && s.extras.waivers !== undefined ? { extras: less(s.extras, 'waivers') } : {};
  return { ...s, get: { ...get, each, order: 'blind', own: 'shared', budget: { ...budget, holds: 'paid' } }, count: { best: each }, ...rank, ...extras };
}

const holdsPaid = (s) => isObj(s) && isObj(s.get) && isObj(s.get.budget) && s.get.budget.holds === 'paid';
/** A salary cap is won on the most points, with nothing beside it: no captain, no twist, no questions, no sides, no head to head. */
const [SCORED, RANKED] = [['captain', 'bounty', 'roles', 'twist', 'multiply'], ['race', 'cut', 'teams', 'handicap', 'playoffs']];
const more = (s) => holdsPaid(s) && ((Array.isArray(s.ask) && s.ask.length > 0) || (isObj(s.score) && SCORED.some((k) => s.score[k])) || (isObj(s.rank) && ((s.rank.by !== undefined && s.rank.by !== 'total') || RANKED.some((k) => s.rank[k]))));
const plainPaid = (s) => {
  const next = less(s, 'ask');
  if (isObj(s.score)) next.score = Object.fromEntries(Object.entries(s.score).filter(([k]) => !SCORED.includes(k)));
  if (isObj(s.rank)) next.rank = { by: 'total' };
  return next;
};

function less(o, key) { return Object.fromEntries(Object.entries(o).filter(([k]) => k !== key)); }

/** Each: where it is in a game (`at`), its name to somebody who asked for it (`name`), whether a game has it, why a new one can't, in a person's words, and the same game without it (none
 *  where the game would be nothing without it), for one read from what somebody typed. */
const NO_SCREEN = [
  { id: 'couchWord', at: 'ask', on: (s) => Array.isArray(s.ask) && s.ask.some((q) => isObj(q) && isObj(q.settle) && q.settle.by === 'couch'), why: "There's nowhere to say what happened yet, so a question only you can settle would never be settled", without: (s) => { const ask = s.ask.filter((q) => !(isObj(q) && isObj(q.settle) && q.settle.by === 'couch')); return ask.length ? { ...s, ask } : null; } },
  { id: 'chosenTeams', name: 'Picking your own teams', at: 'rank.teams.made', on: (s) => isObj(s.rank) && isObj(s.rank.teams) && s.rank.teams.made === 'choose', why: "There's nowhere to pick a team yet: teams are drawn at the start", without: (s) => ({ ...s, rank: { ...s.rank, teams: less(s.rank.teams, 'made') } }) },
  { id: 'host', at: 'card.from', on: (s) => isObj(s.card) && s.card.from === 'host', why: "There's nowhere for a host to set the questions yet" },
  { id: 'keepers', name: 'Keepers', at: 'get.keep', on: (s) => isObj(s.get) && isObj(s.get.keep), why: "There's nowhere to choose who you keep yet", without: (s) => ({ ...s, get: less(s.get, 'keep') }) },
  { id: 'pricesMove', name: 'Prices that move', at: 'get.budget', on: (s) => isObj(s.get) && isObj(s.get.budget) && (isObj(s.get.budget.trade) || (s.get.order !== 'auction' && s.get.budget.holds !== 'paid')), why: "What you pay for somebody is what they cost while they're yours: we don't make games where it moves any more", without: heldAtPaid },
  { id: 'paidAnd', name: 'Anything on top', at: 'get.budget.holds', on: (s) => more(s) || (Array.isArray(s.stages) && s.stages.some((x) => isObj(x) && holdsPaid(x.game))), why: "Salary cap is its people, its money and the most points: there's nowhere on its page for more yet", without: (s) => (holdsPaid(s) ? plainPaid(s) : null) },
  { id: 'askedChange', name: 'Saying yes to a new draft', at: 'extras.changes.ok', on: (s) => isObj(s.extras) && isObj(s.extras.changes) && ['maker', 'vote'].includes(s.extras.changes.ok), why: "There's nowhere to say yes to a new draft yet: it starts by itself", without: (s) => ({ ...s, extras: less(s.extras, 'changes') }) },
  { id: 'share', name: 'Sharing a team', at: 'extras.seats', on: (s) => isObj(s.extras) && isObj(s.extras.seats), why: "There's nowhere to join somebody's team yet, so nobody could share one", without: (s) => ({ ...s, extras: less(s.extras, 'seats') }) },
  { id: 'roles', name: 'Secret traitors', at: 'score.roles', on: (s) => isObj(s.score) && isObj(s.score.roles), why: "We don't make games with secret traitors any more", without: (s) => ({ ...s, score: less(s.score, 'roles') }) },
];

/** Whether the couch's own word can settle a question of a new game: there's a screen to say it on. */
const couchSays = !NO_SCREEN.some((x) => x.id === 'couchWord');

/** The games in a spec: itself and its stages'. */
const gamesIn = (spec) => (isObj(spec) ? [spec, ...(Array.isArray(spec.stages) ? spec.stages.map((x) => x && x.game).filter(isObj) : [])] : []);

/** The first of them a game has, itself or in one of its stages: { id, at, why }, or null. `had`: the game as it is already, where it's one that's going: what it has, it keeps, whatever else is changed. */
function noScreen(spec, had = null) {
  if (!isObj(spec)) return null;
  const [games, before] = [gamesIn(spec), gamesIn(had)];
  const hit = NO_SCREEN.find((x) => games.some((g) => x.on(g)) && !before.some((g) => x.on(g)));
  return hit ? { id: hit.id, at: hit.at, why: hit.why } : null;
}

/** A game read from what somebody typed, with each of them taken out where it still leaves a game: { spec, out: [{ at, name, why }] }. */
function withoutHeld(spec) {
  const out = [];
  if (!isObj(spec)) return { spec, out };
  const fit = (g) => {
    for (const x of NO_SCREEN) {
      const next = x.without && x.on(g) ? x.without(g) : null;
      if (!next) continue;
      g = next;
      if (!out.some((o) => o.at === x.at)) out.push({ at: x.at, name: x.name, why: x.why });
    }
    return g;
  };
  const whole = fit(spec);
  return { spec: Array.isArray(whole.stages) ? { ...whole, stages: whole.stages.map((st) => (isObj(st) && isObj(st.game) ? { ...st, game: fit(st.game) } : st)) } : whole, out };
}

module.exports = { NO_SCREEN, couchSays, noScreen, withoutHeld };
